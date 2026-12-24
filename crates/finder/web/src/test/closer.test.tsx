// The photograph up close, and how it stays on the phone when the console has the next one.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ImagingView, ObservingSession, PlanView } from "../api";
import type { Shot } from "../parts/shots";
import { fresh, headline, later, more, night, press, serve, tap, type Body, type Recorded } from "./page";

fresh();

const M42 = "2026-01-16T02-00-00Z-M42";
const M45 = "2026-01-16T03-00-00Z-M45";
const LIES = "runs/2026-01-16T02-00-57Z-M42";
const T = night("runEnded").session.time;
const DAY = 86_400;

/** M42 with so many photos in it, of fifteen seconds each, under way or over. */
const m42 = (name: "runStacking" | "runEnded", stacked: number) =>
  night(name, (n) => {
    const preview = `/api/imaging/stack/preview.jpg?n=${stacked}`;
    Object.assign(n.imaging["stack"] as Body, { stacked, exposure_s: 15 * stacked, preview });
    Object.assign(n.imaging["run"] as Body, { subs: { stacked, dropped: {} } });
    (n.imaging["run"] as Body)["settings"] = { subs: null, duration_s: 7200, keep_subs: true };
  });
const going = (stacked: number) => m42("runStacking", stacked);
const ended = (stacked: number) => m42("runEnded", stacked);
/** The same, but its single photos went when it was over. */
const alone = (n: Recorded) => {
  (n.imaging["run"] as { settings: Body }).settings["keep_subs"] = false;
  return n;
};

/** A list has gone on from there to M45: still on its way, or with its first photos. */
const onToM45 = (state: "slewing" | "stacking") =>
  night("runStacking", (n) => {
    n.session.time = T + 60;
    const run = n.imaging["run"] as Body;
    const target = { ...(run["target"] as Body), id: "M45", name: "M45" };
    Object.assign(run, { id: M45, by: "plan", state, started_at: T + 1, target });
    if (state === "slewing") {
      delete run["folder"];
      n.imaging["stack"] = ended(100).imaging["stack"] as Body;
      n.session["mount"] = { ...(n.session["mount"] as Body), moving: true };
    } else {
      run["folder"] = "runs/2026-01-16T03-01-00Z-M45";
      const preview = "/api/imaging/stack/preview.jpg?n=3";
      Object.assign(n.imaging["stack"] as Body, { id: "2026-01-16T03-01-00Z-M45", stacked: 3, preview });
    }
  });

/** One of a night's targets, done with unless something else is said, and a list of them at its last one. */
const item = (name: string, more: Body): Body => ({
  target: name,
  name,
  duration_s: 3600,
  keep_subs: true,
  stacked_s: 1500,
  stacked_subs: 100,
  runs: 1,
  failures: 0,
  done: true,
  expected_s: 3600,
  short: false,
  ...more,
});
const list = (...items: Body[]): Body => ({
  state: "running",
  by: "page",
  items,
  current: { item: items.length - 1, target: "M45", run: M45, stacking_since: T },
  rest_at_end: true,
  next: null,
  expected: [{ item: items.length - 1, start: T, stacking_from: T, end: T + 3600, until: "share" }],
  disk: { need_bytes: null, free_bytes: null },
  alerts: [],
  message: "",
  ended: null,
});

/** Whether anything more goes into it, and what it still thinks about. As a rule it is quick. */
const store = { full: false, held: null as (() => void)[] | null };
/** As much of a browser's own store as the page asks of it. It outlives the page. */
function shelf(...first: Shot[] | ["empty"]) {
  const rows = new Map(first.flatMap((shot) => (shot === "empty" ? [] : [[shot.run, shot]])));
  const shots = {
    put: (shot: Shot) => {
      if (store.full) throw new DOMException("There is no room left.", "QuotaExceededError");
      return { result: rows.set(shot.run, shot) && shot.run };
    },
    get: (run: string) => ({ result: rows.get(run) }),
    delete: (run: string) => ({ result: void rows.delete(run) }),
    getAllKeys: () => ({ result: [...rows.keys()] }),
  };
  const db = {
    close: () => undefined,
    transaction: () => {
      if (first[0] === "empty") throw new DOMException("There is no such store in it.", "NotFoundError");
      const turn = { objectStore: () => shots, oncomplete: () => undefined };
      queueMicrotask(() => turn.oncomplete());
      return turn;
    },
  };
  vi.stubGlobal("indexedDB", {
    open: () => {
      const opening = { result: db, onsuccess: () => undefined };
      const go = () => opening.onsuccess();
      if (store.held != null) store.held.push(go);
      else queueMicrotask(go);
      return opening;
    },
  });
  return rows;
}

/** One that is on the shelf. Its picture is as many bytes long as it has photos. */
const shot = (run: string, target: string, photos: number, at = T): Shot => ({
  run,
  target,
  folder: `runs/${run}`,
  at,
  photos,
  light: 15 * photos,
  jpeg: new ArrayBuffer(photos),
});
const album = (prints: Record<string, { photos: number; at: number; light?: number; run?: string }>) => {
  const small = Object.entries(prints).map(([id, print]) => [id, { url: `data:,${id}`, w: 720, h: 478, ...print }]);
  localStorage.setItem("finder.album", JSON.stringify(Object.fromEntries(small)));
};

/** What the console draws, as many bytes long as it has photos, and each time that it was asked for it. */
function pictures() {
  const plain = fetch;
  const at = {
    asked: [] as number[],
    draw: async (photos: number, _signal?: AbortSignal | null) =>
      new Response(new Uint8Array(photos), { headers: { "content-type": "image/jpeg" } }) as Response,
  };
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const photos = /preview\.jpg\?n=(\d+)/.exec(String(input))?.[1];
    if (photos == null) return plain(input, init);
    at.asked.push(Number(photos));
    return at.draw(Number(photos), init?.signal);
  });
  return at;
}

/** How large pictures are, and what a slow link still has on its way. Without one they are there at once. */
const link = { size: [1236, 824], held: null as HTMLImageElement[] | null };
/** The first of them has come, or is lost. Behind the photo up close the page's own window asks for the same ones. */
const over = (what: "load" | "error", n: string) =>
  act(async () => {
    const those = link.held!.filter((img) => img.src.includes(`?n=${n}&`));
    link.held = link.held!.filter((img) => !those.includes(img));
    for (const img of those) img.dispatchEvent(new Event(what));
  });

// A clock or a stand-in that a test has put in place goes with it, before anything else waits for the time.
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Object.assign(store, { full: false, held: null });
});
beforeEach(() => {
  URL.createObjectURL = (what) => `blob:${(what as Blob).size}`;
  URL.revokeObjectURL = () => undefined;
  Object.assign(link, { size: [1236, 824], held: null });
  vi.stubGlobal("Image", function () {
    const img = document.createElement("img");
    Object.defineProperties(img, { naturalWidth: { value: link.size[0] }, naturalHeight: { value: link.size[1] } });
    queueMicrotask(() => {
      if (link.held != null && img.src.includes("?n=")) link.held.push(img);
      else img.dispatchEvent(new Event("load"));
    });
    return img;
  });
});

/** The whole page, on a console with a picture to give. */
async function open(first: Recorded, { stage = "", plan = null as Body | null } = {}) {
  const at = serve(first);
  at.answer["/api/imaging/plan"] = () => plan;
  const { asked } = pictures();
  localStorage.setItem("finder.begun", String(first.session.time));
  history.replaceState(null, "", `/${stage}`);
  vi.resetModules();
  const [{ Scope }, { refresh }] = await Promise.all([import("../Scope"), import("../console")]);
  await act(async () => void render(<Scope />));
  /** The console says something else from now on. */
  const next = (now: Recorded) =>
    act(async () => {
      at.now = now;
      refresh();
    });
  return { at, asked, next };
}

const photo = () => screen.getByRole("dialog", { name: "The photo up close" });
const words = () => photo().querySelector(".plate")!.textContent!.trim();
/** Where the picture lies, under its name, and which one is on show there. */
const plane = () => within(photo()).getByRole("img", { name: /\w/ });
const picture = () => plane().querySelector("img")?.getAttribute("src");
const caption = () => document.querySelector(".app .plate")!.textContent;
const closer = () => screen.queryByRole("button", { name: "Look closer" });

describe("the photograph up close", () => {
  it("is a tap on it away, and says how much is in it", async () => {
    const { next } = await open(going(100));
    expect(caption()).toBe("Orion Nebula, M42. Tap to look closer.");
    await tap("Look closer");
    expect(words()).toBe("Orion Nebula, M42. 100 photos, 25 min of light.");
    expect(picture()).toMatch(/preview\.jpg\?n=100&of=/);
    const save = within(photo()).getByRole("link", { name: "Save picture" });
    expect(save.getAttribute("href")).toBe(picture());
    expect(save.getAttribute("download")).toBe("Orion-Nebula-M42.jpg");
    // It grows on while somebody looks. Nothing of it is on the telescope's computer before it is over.
    await next(going(128));
    await waitFor(() => expect(words()).toBe("Orion Nebula, M42. 128 photos, 32 min of light."));
    expect(photo().textContent).not.toMatch(/computer|FITS/);
    await next(ended(130));
    await waitFor(() =>
      expect(photo().textContent).toContain(`On the telescope's computer, with every photo: ${LIES}`),
    );
    const fits = within(photo()).getByRole("link", { name: "Save FITS" });
    expect(fits.getAttribute("href")).toBe("/api/imaging/stack/stack.fits");
    // That is the one place for it: the page itself has no second one.
    await tap("Close");
    expect(screen.queryByRole("link", { name: "Save picture" })).toBeNull();
  });

  it("promises nobody the single photos where only the picture was kept", async () => {
    await open(alone(ended(130)));
    await tap("Look closer");
    expect(photo().textContent).toContain(`On the telescope's computer: ${LIES}`);
  });

  it("says so where it was asked for in the chat", async () => {
    const first = going(100);
    (first.imaging["run"] as Body)["by"] = "mcp";
    await open(first);
    expect(caption()).toBe("Orion Nebula, M42, asked for in the chat. Tap to look closer.");
  });

  it("says when it stands still until somebody comes, which only the page behind has a button for", async () => {
    const { next } = await open(going(40));
    await press(closer()!);
    expect(words()).toBe("Orion Nebula, M42. 40 photos, 10 min of light.");
    const still = going(40);
    Object.assign(still.imaging["run"] as Body, { state: "paused_by_tracker" });
    still.session["track"] = {
      ...(still.session["track"] as Body),
      wanted: false,
      state: "off",
      ended_reason: "stopped",
    };
    await next(still);
    await waitFor(() =>
      expect(words()).toBe("Orion Nebula, M42. 40 photos, 10 min of light. It stopped following M42."),
    );
    await tap("Close");
    expect(headline()).toBe("It stopped following M42");
    expect(screen.getByRole("button", { name: "Go back to M42" })).toBeTruthy();
  });

  it("says it by name where the next target waits, and nothing of one that is only chosen", async () => {
    const { next } = await open(ended(100));
    await press(closer()!);
    const set = ended(100);
    set.session["target"] = { ...(set.session["target"] as Body), id: "M45", messier: "M45" };
    set.session["goto_refusal"] = "M45 is below 20°.";
    await next(set);
    await waitFor(() => expect(headline()).toBe("On M42"));
    expect(words()).toBe("Orion Nebula, M42. 100 photos, 25 min of light.");
    const on = onToM45("slewing");
    Object.assign(on.imaging["run"] as Body, { state: "paused_by_tracker" });
    on.session["track"] = { ...(on.session["track"] as Body), wanted: false, state: "off", ended_reason: "stopped" };
    on.session["mount"] = { ...(on.session["mount"] as Body), moving: false };
    await next(on);
    const taken = "Orion Nebula, M42. 100 photos, 25 min of light.";
    await waitFor(() => expect(words()).toBe(`${taken} It stopped following M45.`));
    // The titles of the page behind mostly leave out whose they are.
    Object.assign(on.imaging["run"] as Body, { state: "focus_pause", focus: { verdict: "clearly_out" } });
    await next(on);
    await waitFor(() => expect(headline()).toBe("The stars have gone soft"));
    expect(words()).toBe(`${taken} M45: the stars have gone soft.`);
    Object.assign(on.imaging["run"] as Body, { state: "slewing" });
    await next(on);
    await waitFor(() => expect(words()).toBe(taken));
  });

  it("says when the list waits between two, and when something broke this one off", async () => {
    const plan = { ...list(item("M42", {}), item("M45", { done: false })), state: "paused", current: null };
    const failed = onToM45("slewing");
    const over = { ...(ended(100).imaging["run"] as { ended: Body }).ended, reason: "subs_failing" };
    Object.assign(failed.imaging["run"] as Body, { state: "ended", ended: over });
    const { at, next } = await open(ended(100));
    await press(closer()!);
    const taken = "Orion Nebula, M42. 100 photos, 25 min of light.";
    expect(words()).toBe(taken);
    at.answer["/api/imaging/plan"] = () => plan;
    await next(failed);
    await waitFor(() => expect(words()).toBe(`${taken} Nothing saved, twice in a row.`));
    at.answer["/api/imaging/plan"] = () => null;
    const pushed = ended(100);
    Object.assign((pushed.imaging["run"] as Body)["ended"] as Body, { reason: "pushed_away" });
    await next(pushed);
    await waitFor(() => expect(words()).toBe(`${taken} The telescope was pushed.`));
  });

  it("stays when a list goes on to its next target, with Stop at hand while the telescope moves", async () => {
    shelf();
    album({ M42: { photos: 100, at: T, run: M42 } });
    const { at, next } = await open(ended(100));
    await tap("Look closer");
    const shown: unknown[] = [];
    const watch = new MutationObserver(() => shown.push(picture()));
    watch.observe(plane(), { childList: true });
    // The console has it until the next one is photographed.
    await next(onToM45("slewing"));
    const halt = await within(photo()).findByRole("button", { name: "Stop the telescope" });
    expect(words()).toBe("Orion Nebula, M42. 100 photos, 25 min of light.");
    expect(photo().textContent).toContain(LIES);
    expect(within(photo()).queryByRole("link")).toBeNull();
    // Then that address gives the next one's.
    await next(onToM45("stacking"));
    await waitFor(() => expect(within(photo()).getByRole("link").getAttribute("href")).toBe("blob:100"));
    expect(words()).toBe("Orion Nebula, M42, from earlier tonight. 100 photos, 25 min of light.");
    expect(photo().textContent).toContain(LIES);
    // The large one stayed until the one kept here had come. The small one was never on show.
    expect(shown).toEqual(["blob:100"]);
    watch.disconnect();
    expect(within(photo()).queryByRole("button", { name: "Stop the telescope" })).toBeNull();
    expect(words()).toMatch(/^Orion Nebula, M42, from earlier tonight\./);
    await next(onToM45("slewing"));
    await press(await within(photo()).findByRole("button", { name: "Stop the telescope" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(at.told.some((order) => /DELETE|stop/.test(order))).toBe(true);
    expect(halt.isConnected).toBe(false);
  });

  it("does not take a finger for Stop that came down on what stood there before", async () => {
    const { at, next } = await open(ended(100));
    await tap("Look closer");
    const orders = () => at.told.filter((order) => /DELETE|stop/.test(order));
    /** What a finger or a mouse does. A key gives a click with no count in it. */
    const lift = (on: Element) => fireEvent.click(on, { detail: 1 });
    fireEvent.pointerDown(within(photo()).getByRole("link", { name: "Save picture" }));
    await next(onToM45("slewing"));
    const halt = await within(photo()).findByRole("button", { name: "Stop the telescope" });
    await act(async () => void lift(halt));
    expect(photo()).toBeTruthy();
    expect(orders()).toEqual([]);
    // Nor one that was on the picture. Pressed itself it stops, whoever tells of that: a screen reader may do without the finger.
    fireEvent.pointerDown(plane());
    await act(async () => void lift(halt));
    expect(orders()).toEqual([]);
    await act(async () => void lift(halt));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(orders()).not.toEqual([]);
  });

  it.each([
    ["on it, also where it has gone and come back meanwhile", (halt: Element) => halt],
    // A browser may move a tap onto the button that it has only just missed.
    ["just beside it", (halt: Element) => halt.closest(".bar")!],
  ])("takes a finger for Stop that came down %s", async (_, spot) => {
    shelf();
    const { at, next } = await open(ended(100));
    await tap("Look closer");
    await next(onToM45("slewing"));
    const halt = await within(photo()).findByRole("button", { name: "Stop the telescope" });
    fireEvent.pointerDown(spot(halt));
    await next(ended(100));
    await within(photo()).findByRole("link", { name: "Save picture" });
    await next(onToM45("slewing"));
    const again = await within(photo()).findByRole("button", { name: "Stop the telescope" });
    expect(again).not.toBe(halt);
    await act(async () => void fireEvent.click(again, { detail: 1 }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(at.told.some((order) => /DELETE|stop/.test(order))).toBe(true);
  });

  it("does not take a finger for Stop that came down on Close, though both were there", async () => {
    const { at, next } = await open(ended(100));
    await tap("Look closer");
    await next(onToM45("slewing"));
    const halt = await within(photo()).findByRole("button", { name: "Stop the telescope" });
    // The phone is turned under it, and the buttons lie elsewhere.
    fireEvent.pointerDown(within(photo()).getByRole("button", { name: "Close" }));
    await act(async () => void fireEvent.click(halt, { detail: 1 }));
    expect(photo()).toBeTruthy();
    expect(at.told.filter((order) => /DELETE|stop/.test(order))).toEqual([]);
  });

  it("does not take a finger that was on Stop for what comes in its place either", async () => {
    shelf();
    const { next } = await open(ended(100));
    await tap("Look closer");
    await next(onToM45("slewing"));
    fireEvent.pointerDown(await within(photo()).findByRole("button", { name: "Stop the telescope" }));
    await next(ended(100));
    const save = await within(photo()).findByRole("link", { name: "Save picture" });
    expect(fireEvent.click(save, { detail: 1 })).toBe(false);
  });

  it.each([
    ["a finger", (on: Element) => fireEvent.pointerDown(on) && fireEvent.click(on, { detail: 1 })],
    ["a key, whatever a finger did before", (on: Element) => fireEvent.pointerDown(plane()) && fireEvent.click(on)],
  ])("stops at once by %s", async (_, by) => {
    const { at, next } = await open(ended(100));
    await tap("Look closer");
    await next(onToM45("slewing"));
    const halt = await within(photo()).findByRole("button", { name: "Stop the telescope" });
    await act(async () => void by(halt));
    expect(at.told.some((order) => /DELETE|stop/.test(order))).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is the finished one, where the list went on before this page heard that it was over", async () => {
    shelf();
    const { asked, next } = await open(going(64));
    await waitFor(() => expect(asked).toEqual([64]));
    await press(closer()!);
    await next(onToM45("slewing"));
    await waitFor(() => expect(words()).toBe("Orion Nebula, M42. 100 photos, 25 min of light."));
    expect(picture()).toMatch(/preview\.jpg\?n=100&of=/);
    await waitFor(() => expect(asked).toEqual([64, 100]));
    await next(onToM45("stacking"));
    await waitFor(() => expect(picture()).toBe("blob:100"));
    expect(words()).toBe("Orion Nebula, M42, from earlier tonight. 100 photos, 25 min of light.");
  });

  it("goes when there is nothing left to show of it, whatever there is of its target from another night", async () => {
    shelf(shot("2026-01-10T02-00-00Z-M42", "M42", 90));
    album({ M42: { photos: 90, at: T - 6 * DAY, run: "2026-01-10T02-00-00Z-M42" } });
    const { asked, next } = await open(going(5));
    await tap("Look closer");
    expect(words()).toMatch(/5 photos/);
    await next(onToM45("stacking"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.querySelector(".app")!.hasAttribute("inert")).toBe(false);
    expect(asked).toEqual([]);
  });

  it("says when the telescope is out of reach, for nobody sees the page behind it say so", async () => {
    const { next } = await open(going(100));
    const { setNight } = await import("../console");
    await tap("Look closer");
    act(() => setNight({ online: false }));
    expect(words()).toBe("Orion Nebula, M42. 100 photos, 25 min of light. Can't reach the telescope.");
    await next(going(101));
    await waitFor(() => expect(words()).toBe("Orion Nebula, M42. 101 photos, 25 min of light."));
  });

  it("keeps the picture that it has until the next one has come, however slow the link", async () => {
    const { next } = await open(going(20));
    await tap("Look closer");
    expect(picture()).toContain("?n=20&");
    link.held = [];
    for (const photos of [21, 22, 23]) await next(going(photos));
    await waitFor(() => expect(words()).toBe("Orion Nebula, M42. 23 photos, 6 min of light."));
    expect(picture()).toContain("?n=20&");
    // One that is on its way may come. The ones in between are skipped.
    await over("load", "21");
    expect(picture()).toContain("?n=21&");
    expect(link.held.map((img) => /n=(\d+)/.exec(img.src)![1])).toEqual(["23", "23"]);
    // Lost on the way, it is asked for again. Until then the last one stays.
    await over("error", "23");
    expect(link.held).toEqual([]);
    expect(picture()).toContain("?n=21&");
    await waitFor(() => expect(link.held).toHaveLength(2));
    await over("load", "23");
    expect(picture()).toContain("?n=23&");
  });

  it("is the small copy of the same one until it has come over a slow link", async () => {
    album({ M42: { photos: 64, at: T, run: M42 } });
    await open(going(100));
    link.held = [];
    await tap("Look closer");
    expect(words()).toBe("Orion Nebula, M42. 100 photos, 25 min of light.");
    expect(picture()).toBe("data:,M42");
    expect(within(photo()).getByRole("link").getAttribute("href")).toContain("?n=100&");
    await over("load", "100");
    expect(picture()).toContain("?n=100&");
  });

  it("is no small copy of another night's meanwhile", async () => {
    album({ M42: { photos: 90, at: T - 6 * DAY, run: "2026-01-10T02-00-00Z-M42" } });
    await open(going(5));
    link.held = [];
    await tap("Look closer");
    expect(picture()).toBeUndefined();
    await over("load", "5");
    expect(picture()).toContain("?n=5&");
  });

  /** Where its middle lies, from the middle of the screen, and how large it is. */
  const lies = ([wide, high] = [innerWidth, innerHeight]) => {
    const { width, height, transform } = plane().style;
    const [, x, y, turned, scale] = /^translate\((.+?)px, (.+?)px\)( rotate\(90deg\))? scale\((.+?)\)$/.exec(
      transform,
    )!;
    const [s, w, h] = [parseFloat(scale!), parseFloat(width), parseFloat(height)];
    const [across, down] = turned ? [-h * s, w * s] : [w * s, h * s];
    return { x: Number(x) + across / 2 - wide / 2, y: Number(y) + down / 2 - high / 2, s };
  };

  it("goes in where it is tapped twice, and out again", async () => {
    link.size = [1648, 1094];
    const { next } = await open(going(100));
    await tap("Look closer");
    // It fills the screen, whole pixels or not, and so does a small copy of it.
    const fit = Math.max(innerWidth / 1648, innerHeight / 1094);
    expect(lies()).toEqual({ x: expect.closeTo(0), y: expect.closeTo(0), s: expect.closeTo(fit) });
    fireEvent.doubleClick(photo(), { clientX: innerWidth / 2 + 100, clientY: innerHeight / 2 - 50 });
    // What was under the finger still is, and a mouse that only moves over it leaves it there.
    for (const clientX of [300, 340]) fireEvent.pointerMove(photo(), { pointerId: 1, clientX, clientY: 300 });
    expect(lies()).toEqual({ x: expect.closeTo(-140), y: expect.closeTo(70), s: expect.closeTo(fit * 2.4) });
    link.size = [824, 547];
    await next(going(128));
    await waitFor(() =>
      expect(lies()).toEqual({ x: expect.closeTo(-140), y: expect.closeTo(70), s: expect.closeTo(fit * 4.8) }),
    );
    fireEvent.doubleClick(photo(), { clientX: 10, clientY: 10 });
    expect(lies().s).toBeCloseTo(fit * 2);
    // Never beyond its edge.
    fireEvent.wheel(photo(), { deltaY: -400, clientX: 0, clientY: 0 });
    fireEvent.pointerDown(photo(), { pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(photo(), { pointerId: 1, clientX: 9000, clientY: 9000 });
    const { x, y, s } = lies();
    expect([x, y]).toEqual([expect.closeTo((824 * s - innerWidth) / 2), expect.closeTo((547 * s - innerHeight) / 2)]);
    // A hand that moves it does not drag it out of the page.
    expect(fireEvent.dragStart(plane().querySelector("img")!)).toBe(false);
  });

  it("lies on its side where the screen is tall, and moves the way a finger does", async () => {
    vi.stubGlobal("innerWidth", 390);
    vi.stubGlobal("innerHeight", 844);
    await open(going(100));
    await tap("Look closer");
    const { transform } = plane().style;
    expect(transform).toContain("rotate(90deg)");
    // As high as the screen, and as wide or wider.
    const fit = Math.max(390 / 824, 844 / 1236);
    expect(lies()).toEqual({ x: expect.closeTo(0), y: expect.closeTo(0), s: expect.closeTo(fit) });
    fireEvent.pointerDown(photo(), { pointerId: 1, clientX: 200, clientY: 400 });
    fireEvent.pointerMove(photo(), { pointerId: 1, clientX: 230, clientY: 440 });
    // There is more of it at its sides, and nothing above or below.
    expect(lies()).toEqual({ x: expect.closeTo(30), y: expect.closeTo(0), s: expect.closeTo(fit) });
  });

  it("has the same spot in the middle at once when the phone is turned, and no edge on the screen", async () => {
    vi.stubGlobal("innerWidth", 390);
    vi.stubGlobal("innerHeight", 844);
    await open(going(100));
    await tap("Look closer");
    const fit = lies().s;
    // To the right on the screen is up on the picture while that lies on its side, and down is to the right.
    fireEvent.doubleClick(photo(), { clientX: 195 + 50, clientY: 422 + 100 });
    expect(lies()).toEqual({ x: expect.closeTo(-70), y: expect.closeTo(-140), s: expect.closeTo(fit * 2.4) });
    vi.stubGlobal("innerWidth", 844);
    vi.stubGlobal("innerHeight", 390);
    fireEvent(window, new Event("resize"));
    expect(plane().style.transform).not.toContain("rotate");
    expect(lies()).toEqual({ x: expect.closeTo(-140), y: expect.closeTo(70), s: expect.closeTo(fit * 2.4) });
    // As far as it goes to one side, there is less room for that on another screen.
    fireEvent.pointerDown(photo(), { pointerId: 1, clientX: 400, clientY: 200 });
    fireEvent.pointerMove(photo(), { pointerId: 1, clientX: 9000, clientY: 9000 });
    vi.stubGlobal("innerWidth", 1368);
    vi.stubGlobal("innerHeight", 912);
    fireEvent(window, new Event("resize"));
    const { x, y, s } = lies();
    expect([x, y]).toEqual([expect.closeTo((1236 * s - 1368) / 2), expect.closeTo((824 * s - 912) / 2)]);
    // From there it goes with the finger at once.
    fireEvent.pointerMove(photo(), { pointerId: 1, clientX: 8980, clientY: 8990 });
    expect(lies()).toEqual({ x: expect.closeTo(x - 20), y: expect.closeTo(y - 10), s });
  });

  it("leaves fingers and wheel to the page as long as somebody has made that larger", async () => {
    const seen = Object.assign(new EventTarget(), { scale: 1.5 });
    vi.stubGlobal("visualViewport", seen);
    await open(going(100));
    await tap("Look closer");
    const before = lies();
    const all = () => {
      fireEvent.pointerDown(photo(), { pointerId: 1, clientX: 400, clientY: 300 });
      fireEvent.pointerMove(photo(), { pointerId: 1, clientX: 300, clientY: 250 });
      fireEvent.pointerUp(photo(), { pointerId: 1 });
      fireEvent.doubleClick(photo(), { clientX: 400, clientY: 300 });
      return fireEvent.wheel(photo(), { deltaY: -100, ctrlKey: true });
    };
    // Else its buttons may lie beyond the edge of the screen, with no way to get there.
    expect(photo().hasAttribute("data-larger")).toBe(true);
    expect(all()).toBe(true);
    expect(lies()).toEqual(before);
    seen.scale = 1;
    act(() => void seen.dispatchEvent(new Event("resize")));
    expect(photo().hasAttribute("data-larger")).toBe(false);
    expect(all()).toBe(false);
    expect(lies().s).toBeGreaterThan(before.s * 2);
  });

  it("fills the whole screen, also where the browser counts only what is seen of a larger page", async () => {
    vi.stubGlobal("innerWidth", 260);
    vi.stubGlobal("innerHeight", 563);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(390);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(844);
    await open(going(100));
    await tap("Look closer");
    const fit = Math.max(390 / 824, 844 / 1236);
    expect(lies([390, 844])).toEqual({ x: expect.closeTo(0), y: expect.closeTo(0), s: expect.closeTo(fit) });
  });

  it("follows a finger beyond the edge of the screen, and one that the phone takes away is gone", async () => {
    const held: number[] = [];
    HTMLElement.prototype.setPointerCapture = (id) => void held.push(id);
    await open(going(100));
    await tap("Look closer");
    const { x, s } = lies();
    fireEvent.pointerDown(photo(), { pointerId: 7, clientX: 400, clientY: 300 });
    expect(held).toEqual([7]);
    // A call comes in, or the hand wipes over the edge.
    fireEvent.pointerCancel(photo(), { pointerId: 7 });
    fireEvent.pointerDown(photo(), { pointerId: 8, clientX: 500, clientY: 300 });
    fireEvent.pointerMove(photo(), { pointerId: 8, clientX: 460, clientY: 300 });
    // One finger moves it. With the lost one still counted it would have become smaller.
    expect(lies()).toEqual({ x: expect.closeTo(x - 40), y: expect.closeTo(0), s });
    Reflect.deleteProperty(HTMLElement.prototype, "setPointerCapture");
  });

  it("goes in as far as two fingers open, but no farther than there is something to see", async () => {
    link.size = [1648, 1094];
    await open(going(100));
    await tap("Look closer");
    const fit = lies().s;
    const finger = (what: "pointerDown" | "pointerMove" | "pointerUp", pointerId: number, clientX: number) =>
      fireEvent[what](photo(), { pointerId, clientX, clientY: 300 });
    /** The spot of the picture under a point of the screen, in its own pixels from its middle. */
    const under = (clientX: number) => (clientX - innerWidth / 2 - lies().x) / lies().s;
    finger("pointerDown", 1, 400);
    finger("pointerDown", 2, 500);
    const spots = [under(400), under(500)];
    finger("pointerMove", 2, 600);
    expect(lies().s).toBeCloseTo(fit * 2);
    expect([under(400), under(600)]).toEqual(spots.map((spot) => expect.closeTo(spot)));
    // A phone tells of both at once, and only then is anything drawn.
    act(() => {
      finger("pointerMove", 1, 350);
      finger("pointerMove", 2, 550);
    });
    expect(lies().s).toBeCloseTo(fit * 2);
    expect([under(350), under(550)]).toEqual(spots.map((spot) => expect.closeTo(spot)));
    act(() => {
      finger("pointerMove", 1, 400);
      finger("pointerMove", 2, 600);
    });
    finger("pointerUp", 2, 600);
    // One finger alone moves it.
    finger("pointerMove", 1, 350);
    expect(lies().s).toBeCloseTo(fit * 2);
    fireEvent.wheel(photo(), { deltaY: -9000 });
    expect(lies().s).toBeCloseTo(6);
    fireEvent.wheel(photo(), { deltaY: 9000 });
    expect(lies().s).toBeCloseTo(fit / 2);
  });

  it("opens under two fingers in the window as well, and goes in as they go on", async () => {
    await open(going(100));
    const window_ = closer()!;
    const finger = (what: "pointerDown" | "pointerMove" | "pointerUp", pointerId: number, clientX: number) =>
      fireEvent[what](window_, { pointerId, isPrimary: pointerId === 1, clientX, clientY: 300 });
    // One is a tap, or a hand that rests there.
    finger("pointerDown", 1, 400);
    finger("pointerMove", 1, 420);
    expect(screen.queryByRole("dialog")).toBeNull();
    finger("pointerDown", 2, 520);
    finger("pointerDown", 3, 700);
    finger("pointerUp", 3, 700);
    await waitFor(() => expect(picture()).toBeTruthy());
    const { s } = lies();
    // Where they came down, the browser goes on telling of them.
    finger("pointerMove", 1, 420);
    finger("pointerMove", 2, 520);
    expect(lies().s).toBeCloseTo(s);
    finger("pointerMove", 2, 620);
    expect(lies().s).toBeCloseTo(s * 2);
    finger("pointerUp", 1, 420);
    finger("pointerUp", 2, 620);
    // It is open once, however many fingers that took.
    await tap("Close");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  /** Fingers in the window, by their numbers. The second one opens it, and the browser goes on telling of them there. */
  const inWindow = () => {
    const window_ = closer()!;
    return (what: "pointerDown" | "pointerMove" | "pointerUp", pointerId: number, clientX: number) =>
      fireEvent[what](window_, { pointerId, isPrimary: pointerId === 1, clientX, clientY: 300 });
  };

  it("counts a finger that only rests there, and none beyond the first two that move", async () => {
    await open(going(100));
    const finger = inWindow();
    finger("pointerDown", 1, 400);
    finger("pointerDown", 2, 500);
    await waitFor(() => expect(picture()).toBeTruthy());
    const { s } = lies();
    finger("pointerMove", 2, 600);
    expect(lies().s).toBeCloseTo(s * 2);
    finger("pointerMove", 1, 420);
    expect(lies().s).toBeCloseTo(s * 1.8);
    finger("pointerDown", 3, 700);
    finger("pointerMove", 3, 780);
    expect(lies().s).toBeCloseTo(s * 1.8);
    // With one of the two gone it is their second.
    finger("pointerUp", 1, 420);
    finger("pointerMove", 3, 690);
    expect(lies().s).toBeCloseTo(s * 0.9);
  });

  it("goes by the two that move beside a thumb that was there before them", async () => {
    await open(going(100));
    const finger = inWindow();
    finger("pointerDown", 1, 40);
    await later(250);
    finger("pointerDown", 2, 400);
    finger("pointerDown", 3, 500);
    await waitFor(() => expect(picture()).toBeTruthy());
    const { x, s } = lies();
    // A thumb trembles.
    finger("pointerMove", 1, 44);
    finger("pointerMove", 2, 350);
    finger("pointerMove", 3, 550);
    finger("pointerMove", 1, 38);
    // Twice as large, and what lay between the two still does.
    const between = 450 - innerWidth / 2;
    expect(lies()).toMatchObject({ x: expect.closeTo(between - (between - x) * 2), s: expect.closeTo(s * 2) });
  });

  it("goes by the two that move where a palm came between them", async () => {
    await open(going(100));
    const finger = inWindow();
    for (const [id, x] of [
      [1, 400],
      [2, 900],
      [3, 500],
    ] as const)
      finger("pointerDown", id, x);
    await waitFor(() => expect(picture()).toBeTruthy());
    finger("pointerMove", 3, 510);
    const { s } = lies();
    finger("pointerMove", 1, 290);
    // From 110 apart to 220.
    expect(lies().s).toBeCloseTo(s * 2);
    // Even if it does not lie still after that.
    finger("pointerMove", 2, 800);
    expect(lies().s).toBeCloseTo(s * 2);
    finger("pointerMove", 1, 345);
    finger("pointerMove", 3, 455);
    expect(lies().s).toBeCloseTo(s);
  });

  it("goes along with one finger from its first pixel on", async () => {
    await open(going(100));
    await tap("Look closer");
    const { x } = lies();
    fireEvent.pointerDown(photo(), { pointerId: 1, isPrimary: true, clientX: 400, clientY: 300 });
    for (const clientX of [399, 398]) fireEvent.pointerMove(photo(), { pointerId: 1, clientX, clientY: 300 });
    expect(lies().x).toBeCloseTo(x - 2);
  });

  it("has no size to go by from two fingers in the very same place", async () => {
    await open(going(100));
    const finger = inWindow();
    finger("pointerDown", 1, 400);
    finger("pointerDown", 2, 400);
    await waitFor(() => expect(picture()).toBeTruthy());
    const { s } = lies();
    finger("pointerMove", 1, 400);
    expect(lies().s).toBe(s);
    finger("pointerMove", 2, 500);
    finger("pointerMove", 2, 600);
    expect(lies().s).toBeCloseTo(s * 2);
  });

  it("tells nobody of the fingers any more once it is closed", async () => {
    vi.resetModules();
    const { came, onPull } = await import("../look/hand");
    const told = vi.fn();
    const enough = onPull(told);
    came({ pointerId: 1, clientX: 400, clientY: 300 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 410, clientY: 300 });
    enough();
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 420, clientY: 300 });
    expect(told.mock.calls).toEqual([
      [
        [400, 300],
        [410, 300],
      ],
    ]);
  });

  it("opens under two fingers as large as ever where somebody has made the page itself larger", async () => {
    vi.stubGlobal("visualViewport", Object.assign(new EventTarget(), { scale: 1.5 }));
    await open(going(100));
    const finger = inWindow();
    finger("pointerDown", 1, 400);
    finger("pointerDown", 2, 600);
    await waitFor(() => expect(picture()).toBeTruthy());
    const before = lies();
    finger("pointerMove", 1, 450);
    finger("pointerMove", 2, 550);
    expect(lies()).toEqual(before);
  });

  it("lets go of a finger that is lifted just as the page draws itself anew", async () => {
    await open(going(100));
    const { setNight } = await import("../console");
    let now = T;
    // The page hears of it as well, and what that changes is drawn before the next listener is told.
    const draws = () => act(() => setNight({ now: (now += 1) }));
    addEventListener("pointerup", draws);
    const [window_, finger] = [closer()!, inWindow()];
    finger("pointerDown", 1, 400);
    finger("pointerDown", 2, 500);
    await waitFor(() => expect(picture()).toBeTruthy());
    finger("pointerMove", 1, 390);
    finger("pointerMove", 2, 510);
    for (const pointerId of [1, 2]) window_.dispatchEvent(new PointerEvent("pointerup", { pointerId, bubbles: true }));
    removeEventListener("pointerup", draws);
    expect(now).toBe(T + 2);
    const { x, y, s } = lies();
    fireEvent.pointerDown(photo(), { pointerId: 3, clientX: 300, clientY: 300 });
    fireEvent.pointerMove(photo(), { pointerId: 3, clientX: 260, clientY: 300 });
    expect(lies()).toEqual({ x: expect.closeTo(x - 40), y: expect.closeTo(y), s });
  });

  it("forgets a finger that went without a word, as soon as the first of a hand comes down again", async () => {
    await open(going(100));
    await tap("Look closer");
    fireEvent.pointerDown(photo(), { pointerId: 1, isPrimary: true, clientX: 400, clientY: 300 });
    // The photo goes away under it.
    await press(within(photo()).getByRole("button", { name: "Close" }));
    await tap("Look closer");
    const { x, y, s } = lies();
    fireEvent.pointerDown(photo(), { pointerId: 2, isPrimary: true, clientX: 300, clientY: 300 });
    fireEvent.pointerMove(photo(), { pointerId: 2, clientX: 260, clientY: 300 });
    expect(lies()).toEqual({ x: expect.closeTo(x - 40), y: expect.closeTo(y), s });
  });

  it("does not follow a mouse or a pen whose button nobody holds any more", async () => {
    await open(going(100));
    await tap("Look closer");
    for (const pointerType of ["mouse", "pen"]) {
      const held = (what: "pointerDown" | "pointerMove", buttons: number, clientX: number) =>
        fireEvent[what](photo(), { pointerId: 1, isPrimary: true, pointerType, buttons, clientX, clientY: 300 });
      const { x } = lies();
      held("pointerDown", 1, 400);
      held("pointerMove", 1, 380);
      expect(lies().x).toBeCloseTo(x - 20);
      // It has opened a menu, and only that was told of its release.
      for (const clientX of [390, 370, 360]) held("pointerMove", 0, clientX);
      expect(lies().x).toBeCloseTo(x - 20);
    }
  });

  it("goes in as far as two fingers open on a trackpad, and the page around it stays as it is", async () => {
    await open(going(100));
    await tap("Look closer");
    const fit = lies().s;
    // That is how a browser tells of it: a wheel that turns with Ctrl held.
    const wheel = {
      clientX: innerWidth / 2 + 100,
      clientY: innerHeight / 2,
      deltaY: -100 * Math.log(1.5),
      ctrlKey: true,
    };
    expect(fireEvent.wheel(photo(), wheel)).toBe(false);
    expect(lies()).toEqual({ x: expect.closeTo(-50), y: expect.closeTo(0), s: expect.closeTo(fit * 1.5) });
    await tap("Close");
    expect(fireEvent.wheel(document.body, wheel)).toBe(true);
  });

  it("stays as it is where a button on it is pressed twice", async () => {
    await open(going(100));
    await tap("Look closer");
    const before = lies();
    const save = within(photo()).getByRole("link", { name: "Save picture" });
    fireEvent.doubleClick(save);
    expect(lies()).toEqual(before);
    fireEvent.wheel(photo(), { deltaY: -400 });
    const larger = lies();
    expect(larger.s).toBeGreaterThan(before.s);
    fireEvent.pointerDown(save, { pointerId: 1, clientX: 40, clientY: 700 });
    fireEvent.pointerMove(photo(), { pointerId: 1, clientX: 90, clientY: 700 });
    expect(lies()).toEqual(larger);
  });

  it("is not behind the finder's own picture, while that fills the window", async () => {
    await open(going(100));
    const tapped = () => document.querySelectorAll(".window [aria-label='Look closer']").length;
    expect(tapped()).toBe(1);
    await more(/^Finder camera/);
    expect(tapped()).toBe(0);
  });

  it("is one button, also while the picture before it still fades", async () => {
    album({ M42: { photos: 412, at: T }, M45: { photos: 30, at: T } });
    const n = night("focused", (n) => {
      n.session.time = T + DAY;
      n.session["site"] = { lat_deg: 35, lon_deg: -75 };
    });
    await open(n, { stage: "#choose" });
    await press(await screen.findByRole("button", { name: /^Orion Nebula/ }));
    await press(screen.getByRole("button", { name: /^Pleiades/ }));
    expect(document.querySelectorAll(".layer").length).toBe(2);
    await tap("Look closer");
    expect(words()).toMatch(/^Pleiades, M45/);
  });
});

describe("a photograph in red light", () => {
  const colour = () => photo().hasAttribute("data-colour");
  const hold = () => within(photo()).getByRole("button", { name: "Hold for colour" });

  it("shows its colours for as long as a finger rests on the button", async () => {
    localStorage.setItem("finder.night", "true");
    await open(going(100));
    await tap("Look closer");
    expect(colour()).toBe(false);
    for (const end of [fireEvent.pointerUp, fireEvent.pointerLeave, fireEvent.pointerCancel, fireEvent.blur]) {
      fireEvent.pointerDown(hold());
      expect(colour()).toBe(true);
      end(hold());
      expect(colour()).toBe(false);
    }
    for (const key of [" ", "Enter"]) {
      fireEvent.keyDown(hold(), { key });
      expect(colour()).toBe(true);
      fireEvent.keyUp(hold(), { key });
      expect(colour()).toBe(false);
    }
    fireEvent.keyDown(hold(), { key: "Tab" });
    expect(colour()).toBe(false);
    // A long press brings up no menu.
    expect(fireEvent.contextMenu(hold())).toBe(false);
  });

  it("goes back to red when the telescope moves on under the finger", async () => {
    localStorage.setItem("finder.night", "true");
    const { next } = await open(ended(100));
    await tap("Look closer");
    fireEvent.pointerDown(hold());
    await next(onToM45("slewing"));
    await within(photo()).findByRole("button", { name: "Stop the telescope" });
    expect(colour()).toBe(false);
  });

  it("goes back to red after ten seconds, whatever still rests on it", async () => {
    localStorage.setItem("finder.night", "true");
    await open(going(100));
    await tap("Look closer");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const pass = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));
    fireEvent.pointerDown(hold());
    await pass(6000);
    // Held anew, it has ten seconds again.
    fireEvent.pointerUp(hold());
    fireEvent.pointerDown(hold());
    await pass(9900);
    expect(colour()).toBe(true);
    // A key that is held says so over and over.
    fireEvent.keyDown(hold(), { key: " ", repeat: true });
    await pass(200);
    expect(colour()).toBe(false);
  });

  it("has no such button in any other light", async () => {
    await open(going(100));
    await tap("Look closer");
    expect(within(photo()).queryByRole("button", { name: "Hold for colour" })).toBeNull();
  });
});

describe("a photograph from another night", () => {
  const tonight = (edit?: (n: Recorded) => void) =>
    night("focused", (n) => {
      n.session.time = T + DAY;
      n.session["site"] = { lat_deg: 35, lon_deg: -75 };
      n.imaging["run"] = null;
      n.imaging["stack"] = null;
      edit?.(n);
    });

  it.each(["#choose/M42", "#choose"])("is a tap away at %s", async (stage) => {
    shelf(shot(M42, "M42", 412));
    album({ M42: { photos: 412, at: T, run: M42 } });
    await open(tonight(), { stage });
    if (stage === "#choose") await press(await screen.findByRole("button", { name: /^Orion Nebula/ }));
    expect(caption()).toBe("Taken last night. Tap to look closer.");
    await tap("Look closer");
    // The small copy is there at once, until the whole one has come.
    await waitFor(() => expect(picture()).toBe("blob:412"));
    expect(words()).toBe("Orion Nebula, M42, from last night. 412 photos, 1 h 43 min of light.");
    expect(photo().textContent).toContain(`On the telescope's computer: runs/${M42}`);
    expect(photo().textContent).not.toMatch(/FITS|small copy/);
  });

  it("says of one from last night as well that every photo of it was kept", async () => {
    shelf({ ...shot(M42, "M42", 412), every: true });
    album({ M42: { photos: 412, at: T, run: M42 } });
    await open(tonight(), { stage: "#choose/M42" });
    await tap("Look closer");
    await waitFor(() => expect(photo().textContent).toContain(`computer, with every photo: runs/${M42}`));
  });

  it.each([
    ["M42", { photos: 412, at: T - 9 * DAY, light: 6180, run: "gone" }, "from Jan 6. 412 photos, 1 h 43 min of light."],
    // From before whole ones were kept.
    ["M45", { photos: 1, at: T }, "from last night. 1 photo."],
  ])("shows the small copy of %s where the whole one is not here, and says so", async (id, print, said) => {
    shelf();
    album({ [id]: print });
    await open(tonight(), { stage: `#choose/${id}` });
    await tap("Look closer");
    expect(picture()).toBe(`data:,${id}`);
    expect(words()).toMatch(new RegExp(`${id}, ${said} Only this small copy is left\\.$`));
    expect(photo().textContent).not.toMatch(/computer/);
  });

  it("shows the small copy where the browser has thrown the whole one away meanwhile", async () => {
    const rows = shelf(shot(M42, "M42", 412));
    album({ M42: { photos: 412, at: T, run: M42 } });
    await open(tonight(), { stage: "#choose/M42" });
    rows.clear();
    await tap("Look closer");
    await waitFor(() => expect(words()).toMatch(/412 photos\. Only this small copy is left\.$/));
    expect(picture()).toBe("data:,M42");
  });

  /** It has it, and won't hand it out. */
  const refusal = () => {
    const opening = { error: new DOMException("The connection is lost.", "UnknownError"), onerror: () => undefined };
    setTimeout(() => opening.onerror());
    return opening as unknown as IDBOpenDBRequest;
  };

  it("is not called gone where a phone that has only just woken up refuses to say", async () => {
    shelf(shot(M42, "M42", 412));
    album({ M42: { photos: 412, at: T, run: M42 } });
    await open(tonight(), { stage: "#choose/M42" });
    const asked = vi.spyOn(indexedDB, "open");
    const close = () => press(within(photo()).getByRole("button", { name: "Close" }));
    // It is asked a second time at once.
    asked.mockImplementationOnce(refusal);
    await tap("Look closer");
    await waitFor(() => expect(picture()).toBe("blob:412"));
    await close();
    asked.mockImplementationOnce(refusal).mockImplementationOnce(refusal);
    await tap("Look closer");
    await later(20);
    expect(asked).toHaveBeenCalledTimes(4);
    expect(picture()).toBe("data:,M42");
    expect(words()).toBe("Orion Nebula, M42, from last night. 412 photos. Only this small copy can be read right now.");
    await close();
    await tap("Look closer");
    await waitFor(() => expect(picture()).toBe("blob:412"));
  });

  it("is never saved from the console once that has another one", async () => {
    shelf(shot(M42, "M42", 100));
    const { at, next } = await open(ended(100));
    await tap("Look closer");
    const save = (what: "picture" | "FITS") => within(photo()).queryByText(`Save ${what}`);
    expect(save("picture")!.getAttribute("href")).toMatch(/^\/api\/imaging\/stack\/preview\.jpg\?n=100&of=/);
    expect(save("FITS")).toBeTruthy();
    store.held = [];
    const plan = list(item("M42", { saved_runs: [M42] }), item("M45", { done: false }));
    at.answer["/api/imaging/plan"] = () => plan;
    await next(onToM45("stacking"));
    // It is still the one on show, until the phone has handed out its own.
    expect(picture()).toContain("?n=100&");
    expect(save("picture")!.getAttribute("href")).toBeNull();
    expect(save("FITS")).toBeNull();
    // Whoever does not wait for it leaves nothing behind.
    const made = vi.spyOn(URL, "createObjectURL").mockClear();
    await press(within(photo()).getByRole("button", { name: "Close" }));
    await act(async () => store.held!.forEach((go) => go()));
    await later(20);
    expect(made).not.toHaveBeenCalled();
    vi.spyOn(indexedDB, "open").mockImplementation(refusal);
    // There is no small copy of it either.
    await press(await screen.findByRole("button", { name: /^M42/ }));
    await waitFor(() => expect(words()).toBe("Orion Nebula, M42. This phone can't read it right now."));
    expect(picture()).toBeUndefined();
    expect(save("picture")).toBeNull();
  });

  it("is never first the small copy of another night, where its target has a better one", async () => {
    shelf(shot(M42, "M42", 60));
    album({ M42: { photos: 900, at: T - 9 * DAY, run: "2026-01-07T02-00-00Z-M42" } });
    await open(onToM45("stacking"), { plan: list(item("M42", { saved_runs: [M42] }), item("M45", { done: false })) });
    const row = await screen.findByRole("button", { name: /^M42/ });
    store.held = [];
    await press(row);
    expect(words()).toBe("");
    expect(within(photo()).queryByRole("img")).toBeNull();
    await act(async () => store.held!.forEach((go) => go()));
    await waitFor(() => expect(picture()).toBe("blob:60"));
    expect(words()).toBe("Orion Nebula, M42, from earlier tonight. 60 photos, 15 min of light.");
  });

  it("lets go of it a while after it was closed, for somebody may be saving it", async () => {
    shelf(shot(M42, "M42", 412));
    album({ M42: { photos: 412, at: T, run: M42 } });
    await open(tonight(), { stage: "#choose/M42" });
    await tap("Look closer");
    await waitFor(() => expect(picture()).toBe("blob:412"));
    const gone: string[] = [];
    URL.revokeObjectURL = (url) => void gone.push(url);
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    fireEvent.click(within(photo()).getByRole("button", { name: "Close" }));
    await act(async () => void (await vi.advanceTimersByTimeAsync(30_000)));
    expect(gone).toEqual([]);
    await act(async () => void (await vi.advanceTimersByTimeAsync(31_000)));
    expect(gone).toEqual(["blob:412"]);
  });

  it("is a tap away while a list is made", async () => {
    shelf(shot(M42, "M42", 412));
    album({ M42: { photos: 412, at: T, run: M42 } });
    const plan = {
      ...list(item("M42", { done: false, stacked_s: 0, stacked_subs: 0 })),
      state: "ready",
      current: null,
    };
    await open(tonight(), { stage: "#night", plan });
    await waitFor(() => expect(caption()).toBe("M42. Taken last night. Tap to look closer."));
    await tap("Look closer");
    await waitFor(() => expect(picture()).toBe("blob:412"));
  });

  it("offers none where there is none", async () => {
    await open(tonight(), { stage: "#choose/M42" });
    expect(caption()).not.toMatch(/Tap/);
    expect(closer()).toBeNull();
  });
});

describe("what a list is done with", () => {
  const on = item("M45", { done: false, stacked_subs: 3, saved_runs: undefined });
  const row = (name: RegExp) => within(document.querySelector<HTMLElement>(".night")!).queryByRole("button", { name });

  it("opens from its row, where this phone has a picture of it", async () => {
    const again = "2026-01-16T02-40-00Z-M42";
    shelf(shot(M42, "M42", 100), shot(again, "M42", 60));
    const plan = list(
      item("M42", { saved_runs: [M42, again], runs: 2 }),
      item("M1", { saved_runs: ["2026-01-16T01-00-00Z-M1"] }),
      item("M31", { failures: 1, stacked_subs: 0, done: true }),
      on,
    );
    await open(onToM45("stacking"), { plan });
    await waitFor(() => expect(row(/^M42/)).toBeTruthy());
    expect(headline()).toMatch(/^M45, /);
    // Asleep while that one was made, this phone has none of M1. M31 came to nothing, and M45 is in the window.
    expect(row(/^M1(?!\d)/)).toBeNull();
    expect(row(/^M31/)).toBeNull();
    expect(row(/^M45/)).toBeNull();
    await press(row(/^M42/)!);
    // The last of its two.
    await waitFor(() => expect(picture()).toBe("blob:60"));
    expect(words()).toBe("Orion Nebula, M42, from earlier tonight. 60 photos, 15 min of light.");
    await press(within(photo()).getByRole("button", { name: "Close" }));
    await tap("Look closer");
    expect(words()).toMatch(/^Pleiades, M45\. 3 photos/);
  });

  it("opens the last one as well, as soon as it is over", async () => {
    const plan = {
      ...list(item("M1", { failures: 1, done: true }), item("M42", { saved_runs: [M42] })),
      current: null,
    };
    await open(ended(12), { plan });
    await waitFor(() => expect(row(/^M42/)).toBeTruthy());
    await press(row(/^M42/)!);
    expect(words()).toMatch(/^Orion Nebula, M42\. 12 photos/);
  });

  it("opens from the window as well, while the telescope is on its way to the next one", async () => {
    shelf();
    const { next } = await open(ended(100), { plan: list(item("M42", { saved_runs: [M42] }), on) });
    await next(onToM45("slewing"));
    await waitFor(() => expect(caption()).toBe("Orion Nebula, M42, just finished. Tap to look closer."));
    expect(headline()).toBe("Moving to M45");
    await tap("Look closer");
    // The console still has it.
    expect(picture()).toMatch(/preview\.jpg\?n=100&of=/);
    expect(words()).toMatch(/^Orion Nebula, M42\. 100 photos/);
  });

  it("has no picture of a mosaic, only of its panels", async () => {
    const { tonightsRows } = await import("../got");
    const request = { target: "M42", keep_subs: true, mosaic: { columns: 2, rows: 1 } };
    const mosaics = [{ name: "M42", columns: 2, rows: 1, step_arcmin: 19, panels: [1, 2], request }];
    const panel = (number: number) =>
      item(`M42 ${19 * number}' W`, { target: "M42", panel: { mosaic: 0, number }, saved_runs: [`${number}`] });
    const plan = { ...list(item("M1", { saved_runs: ["a", "b"] }), panel(1), panel(2)), mosaics };
    const rows = tonightsRows(plan as unknown as PlanView);
    expect(rows.map(({ of, name, runs }) => [of ?? name, runs])).toEqual([
      ["M1", ["a", "b"]],
      ["M42", undefined],
    ]);
  });
});

describe("what is kept on the phone", () => {
  /** Only what keeps them, on what the console says from one moment to the next. */
  async function keeper() {
    const at = serve(night("focused"));
    const console_ = pictures();
    vi.resetModules();
    const [{ setNight, useNight }, shots] = await Promise.all([import("../console"), import("../parts/shots")]);
    const Keeper = () => {
      shots.useKeeper(useNight());
      return null;
    };
    render(<Keeper />);
    const say = (n: Recorded, plan: Body | null = null) =>
      act(async () => {
        at.now = n;
        const [session, imaging] = [n.session as unknown as ObservingSession, n.imaging as unknown as ImagingView];
        setNight({ now: n.session.time, session, imaging, plan: plan as unknown as PlanView | null });
      });
    return { ...shots, at, console_, say, setNight };
  }

  it("is a picture of twenty photos and more, once for each doubling, and the last one", async () => {
    const rows = shelf();
    const { console_, say } = await keeper();
    for (const stacked of [0, 5, 19, 20, 21, 31, 32, 40, 63, 64, 100]) await say(going(stacked));
    expect(console_.asked).toEqual([20, 32, 64]);
    await say(ended(100));
    await say(ended(100));
    expect(console_.asked).toEqual([20, 32, 64, 100]);
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(100));
    const { jpeg, ...rest } = rows.get(M42)!;
    // It is as old as the end of its run, whenever this page came to see it.
    const at = (ended(100).imaging["run"] as { ended: { at: number } }).ended.at;
    expect(rest).toEqual({ run: M42, target: "M42", folder: LIES, every: true, at, photos: 100, light: 1500 });
    expect(jpeg.byteLength).toBe(100);
    expect(rows.size).toBe(1);
  });

  it("is noted without its single photos where they weren't kept", async () => {
    const rows = shelf();
    const { say } = await keeper();
    await say(alone(ended(100)));
    await waitFor(() => expect(rows.get(M42)?.folder).toBe(LIES));
    expect(rows.get(M42)!.every).toBeUndefined();
  });

  it("is the last one also where the list has gone on before this page heard that it was over", async () => {
    const rows = shelf();
    const { console_, say } = await keeper();
    await say(going(64));
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(64));
    // The console has its picture until the next target is photographed.
    await say(onToM45("slewing"));
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(100));
    expect(rows.get(M42)).toMatchObject({ run: M42, target: "M42", folder: LIES, light: 1500 });
    await say(onToM45("stacking"));
    expect(console_.asked).toEqual([64, 100]);
    expect([...rows.keys()]).toEqual([M42]);
  });

  it("is the last one also where the page was opened anew after the list had gone on", async () => {
    const rows = shelf();
    const before = await keeper();
    // The stack begins a moment before the console can say which run it is of.
    const first = going(1);
    delete (first.imaging["run"] as Body)["folder"];
    await before.say(first);
    await before.say(going(64));
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(64));
    cleanup();
    // The console names the next run alone by now.
    const after = await keeper();
    await after.say(onToM45("slewing"));
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(100));
    expect(rows.get(M42)).toMatchObject({ run: M42, target: "M42", folder: LIES, light: 1500 });
  });

  it("is kept also where the browser lets no page remember a word", async () => {
    const rows = shelf();
    for (const what of ["getItem", "setItem"] as const)
      vi.spyOn(Storage.prototype, what).mockImplementation(() => {
        throw new DOMException("The user has said no.", "SecurityError");
      });
    const { say } = await keeper();
    await say(ended(100));
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(100));
  });

  it("is never a stack that was begun by hand, which nobody can say the target of", async () => {
    const rows = shelf();
    const { console_, say } = await keeper();
    await say(ended(100));
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(100));
    const byHand = ended(100);
    const preview = "/api/imaging/stack/preview.jpg?n=30";
    Object.assign(byHand.imaging["stack"] as Body, {
      id: "2026-01-16T04-00-00Z",
      state: "stacking",
      stacked: 30,
      preview,
    });
    await say(byHand);
    await later(20);
    expect(console_.asked).toEqual([100]);
    expect(rows.get(M42)?.photos).toBe(100);
  });

  it("is a short one too, once it is over", async () => {
    const rows = shelf();
    const { say } = await keeper();
    await say(ended(3));
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(3));
  });

  it("is nothing that is no picture, no longer there, or of the next target already", async () => {
    const rows = shelf();
    const { console_, say } = await keeper();
    console_.draw = async () => new Response("{}", { headers: { "content-type": "application/json" } });
    await say(going(20));
    console_.draw = async () => new Response("", { status: 404, headers: { "content-type": "image/jpeg" } });
    await say(going(32));
    let come = (_: Response) => {};
    console_.draw = () => new Promise((yes) => (come = yes));
    await say(ended(40));
    await say(onToM45("stacking"));
    await act(async () => come(new Response(new Uint8Array(3), { headers: { "content-type": "image/jpeg" } })));
    expect(console_.asked).toEqual([20, 32, 40]);
    expect(rows.size).toBe(0);
  });

  it("is not the next target's under its name, where the page has not heard of that one yet", async () => {
    const rows = shelf();
    const { at, console_, say } = await keeper();
    const { draw } = console_;
    // The link is gone while the list goes on, and when it is back the picture comes before the word.
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    console_.draw = () => Promise.reject(new TypeError("Failed to fetch"));
    await say(ended(40));
    at.now = onToM45("stacking");
    console_.draw = draw;
    await act(async () => void (await vi.advanceTimersByTimeAsync(5100)));
    expect(console_.asked).toEqual([40, 40]);
    expect(rows.size).toBe(0);
  });

  it("is the newest of its run, however long an earlier one is on its way", async () => {
    const rows = shelf();
    const { console_, say } = await keeper();
    const { draw } = console_;
    let come = (_: Response) => {};
    console_.draw = () => new Promise((yes) => (come = yes));
    await say(going(64));
    console_.draw = draw;
    await say(ended(100));
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(100));
    await act(async () => come(await draw(64)));
    await later(20);
    expect(rows.get(M42)?.photos).toBe(100);
  });

  it("is an earlier one, however late, as long as no later one has come", async () => {
    const rows = shelf();
    const { console_, say } = await keeper();
    const come: (() => void)[] = [];
    const { draw } = console_;
    console_.draw = (photos) => new Promise((yes) => come.push(() => yes(draw(photos))));
    await say(going(64));
    await say(ended(100));
    await act(async () => come[0]!());
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(64));
    await act(async () => come[1]!());
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(100));
    // The next target begins with few again.
    const next = onToM45("stacking");
    Object.assign(next.imaging["stack"] as Body, { stacked: 20, preview: "/api/imaging/stack/preview.jpg?n=20" });
    await say(next);
    await act(async () => come[2]!());
    await waitFor(() => expect(rows.get(M45)?.photos).toBe(20));
  });

  it("is what the console had when it was asked, however long that takes to come over", async () => {
    const rows = shelf();
    const { console_, say } = await keeper();
    let rest = () => {};
    const body = new ReadableStream<Uint8Array>({
      start: (stream) => {
        rest = () => {
          stream.enqueue(new Uint8Array(100));
          stream.close();
        };
      },
    });
    console_.draw = async () => new Response(body, { headers: { "content-type": "image/jpeg" } });
    await say(ended(100));
    await later(20);
    await say(onToM45("stacking"));
    await act(async () => rest());
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(100));
    expect(rows.get(M42)!.jpeg.byteLength).toBe(100);
  });

  it("is asked for again when the link was gone for a moment, for as long as it can be had", async () => {
    const rows = shelf();
    const { console_, say } = await keeper();
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    const { draw } = console_;
    console_.draw = () => Promise.reject(new TypeError("Failed to fetch"));
    await say(ended(40));
    await act(async () => void (await vi.advanceTimersByTimeAsync(5100)));
    expect(console_.asked).toEqual([40, 40]);
    console_.draw = draw;
    await act(async () => void (await vi.advanceTimersByTimeAsync(5100)));
    expect(rows.get(M42)?.photos).toBe(40);
    await act(async () => void (await vi.advanceTimersByTimeAsync(20_000)));
    expect(console_.asked).toEqual([40, 40, 40]);
    // Not when the next one is on.
    console_.draw = () => Promise.reject(new TypeError("Failed to fetch"));
    await say(going(64));
    await say(onToM45("stacking"));
    await act(async () => void (await vi.advanceTimersByTimeAsync(20_000)));
    expect(console_.asked).toEqual([40, 40, 40, 64]);
  });

  it("is asked for anew where a connection hangs and says nothing at all", async () => {
    const rows = shelf();
    const { console_, say } = await keeper();
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      const late = new AbortController();
      setTimeout(() => late.abort(new DOMException("It took too long.", "TimeoutError")), ms);
      return late.signal;
    });
    const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
    const { draw } = console_;
    const hangs = (signal?: AbortSignal | null) =>
      new Promise<never>((_, no) => signal?.addEventListener("abort", () => no(signal.reason)));
    console_.draw = (_, signal) => hangs(signal);
    await say(ended(100));
    await pass(26_000);
    expect(console_.asked).toEqual([100, 100]);
    // So may the question whose picture that is.
    console_.draw = draw;
    const plain = fetch;
    let silent = 0;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
      String(input) === "/api/imaging" && silent++ === 0 ? hangs(init?.signal) : plain(input, init),
    );
    await pass(26_000);
    expect(rows.size).toBe(0);
    await pass(26_000);
    vi.useRealTimers();
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(100));
  });

  it("is asked for anew where the console cannot say just then whose picture that is", async () => {
    const rows = shelf();
    const { console_, say } = await keeper();
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    const plain = fetch;
    let stumbled = 0;
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) =>
      String(input) === "/api/imaging" && stumbled++ === 0
        ? new Response(JSON.stringify({ error: "busy" }), { status: 503 })
        : plain(input, init),
    );
    await say(ended(100));
    await act(async () => void (await vi.advanceTimersByTimeAsync(5100)));
    vi.useRealTimers();
    expect(console_.asked).toEqual([100, 100]);
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(100));
  });

  it("goes by the console's clock, not by the phone's own, which may be days ahead", async () => {
    const rows = shelf(shot(M42, "M42", 100));
    album({ M42: { photos: 900, at: T - 60 * DAY, run: "long ago" } });
    const { console_, getShots, say, setNight } = await keeper();
    await waitFor(() => expect(getShots().size).toBe(1));
    // That is all there is before the console has said what time it is.
    const on = onToM45("stacking");
    Object.assign(on.imaging["stack"] as Body, { stacked: 20, preview: "/api/imaging/stack/preview.jpg?n=20" });
    await act(async () => setNight({ now: T + 7 * DAY, imaging: on.imaging as unknown as ImagingView }));
    await later(20);
    expect(console_.asked).toEqual([]);
    await say(on);
    await waitFor(() => expect([...rows.keys()]).toEqual([M42, M45]));
  });

  it("is the newest one, also where there was no room for one before it", async () => {
    const rows = shelf();
    const { shotOf, say } = await keeper();
    store.full = true;
    await say(going(64));
    await waitFor(async () => expect((await shotOf(M42))?.photos).toBe(64));
    store.full = false;
    await say(ended(100));
    await waitFor(() => expect(rows.get(M42)?.photos).toBe(100));
    expect((await shotOf(M42))?.photos).toBe(100);
  });

  it("knows what the same page has kept in another tab", async () => {
    vi.resetModules();
    const { bestRuns, keepPrint, printOf } = await import("../parts/album");
    const taken = (id: string, photos: number, run: string) =>
      keepPrint(id, { url: "data:,", w: 720, h: 478, at: T, photos, run });
    const stored = () => {
      const prints = JSON.parse(localStorage.getItem("finder.album")!) as Record<string, { run: string }>;
      return Object.fromEntries(Object.entries(prints).map(([id, { run }]) => [id, run]));
    };
    taken("M42", 100, "here");
    // It is written there all the while this one is open.
    album({ M42: { photos: 412, at: T, run: "there" } });
    taken("M45", 30, "here again");
    expect(stored()).toEqual({ M42: "there", M45: "here again" });
    expect(printOf("M42")?.photos).toBe(412);
    album({ M1: { photos: 30, at: T, run: "there too" } });
    expect([...bestRuns()].sort()).toEqual(["here again", "there", "there too"]);
    // What was too much for the browser is here still, whatever stands there.
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("There is no room left.", "QuotaExceededError");
    });
    taken("M1", 500, "only here");
    taken("M33", 20, "only here too");
    expect([printOf("M1")?.run, printOf("M33")?.run]).toEqual(["only here", "only here too"]);
  });

  it("lets the oldest small copies go where there is no room for all of them", async () => {
    vi.resetModules();
    const { keepPrint, printOf } = await import("../parts/album");
    const write = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
      if (value.length > 1000) throw new DOMException("There is no room left.", "QuotaExceededError");
      write.call(this, key, value);
    });
    const nights = Array.from({ length: 30 }, (_, k) => k + 1);
    for (const k of nights)
      keepPrint(`M${k}`, { url: "data:,", w: 720, h: 478, at: T + k * DAY, photos: 30, run: `night ${k}` });
    const left = Object.keys(JSON.parse(localStorage.getItem("finder.album")!) as object);
    expect(left.length).toBeGreaterThan(8);
    expect(left).toEqual(
      nights
        .slice(-left.length)
        .map((k) => `M${k}`)
        .reverse(),
    );
    // The others are here until the page closes.
    expect(printOf("M1")?.run).toBe("night 1");
  });

  it("lets go of the picture that it made a small copy of", async () => {
    shelf();
    const gone: string[] = [];
    URL.revokeObjectURL = (url) => void gone.push(url);
    const { say } = await keeper();
    await say(ended(100));
    await waitFor(() => expect(gone).toEqual(["blob:100"]));
  });

  it("is not a mosaic's panel beside its target, and is one that somebody has framed like that", async () => {
    const rows = shelf();
    const { console_, say } = await keeper();
    const beside = (by: "plan" | "page") =>
      night("runEnded", (n) => {
        const run = n.imaging["run"] as Body;
        Object.assign(run, { by, target: { ...(run["target"] as Body), name: "M42 19' W" } });
      });
    const request = { target: "M42", keep_subs: true, mosaic: { columns: 2, rows: 1 } };
    const mosaics = [{ name: "M42", columns: 2, rows: 1, step_arcmin: 19, panels: [1, 2], request }];
    const panels = { ...list(item("M42 19' W", { panel: { mosaic: 0, number: 2 } })), mosaics };
    await say(beside("plan"), panels);
    expect(console_.asked).toEqual([]);
    await say(beside("page"));
    await waitFor(() => expect([...rows.values()].map((shot) => shot.target)).toEqual(["M42"]));
  });

  it("is each target's best and all of the last day, and nothing else", async () => {
    const [old, best, late] = ["2026-01-14T02-00-00Z-M1", "2026-01-02T04-00-00Z-M1", "2026-01-15T08-00-00Z-M31"];
    const rows = shelf(shot(old, "M1", 20), shot(best, "M1", 90), shot(late, "M31", 30));
    album({ M1: { photos: 90, at: T - 14 * DAY, run: best }, M31: { photos: 300, at: T - 60 * DAY, run: "long ago" } });
    const { getShots, say } = await keeper();
    await waitFor(() => expect(getShots().size).toBe(3));
    await say(ended(100));
    await waitFor(() => expect([...rows.keys()]).toEqual([best, late, M42]));
    expect([...getShots()].sort()).toEqual([best, late, M42].sort());
  });

  it("leaves a small copy for the list too, which knows its run and its light", async () => {
    shelf();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: () => undefined } as never);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:small");
    const { say } = await keeper();
    const { printOf } = await import("../parts/album");
    await say(ended(100));
    const small = { url: "data:small", w: 720, h: 480, photos: 100, light: 1500, run: M42 };
    await waitFor(() => expect(printOf("M42")).toMatchObject(small));
  });

  it("is best by the light in it, not by how many photos that took", async () => {
    vi.resetModules();
    const { bestRuns, keepPrint } = await import("../parts/album");
    const taken = (run: string, photos: number, light?: number) =>
      keepPrint("M42", { url: "data:,", w: 720, h: 478, at: T, run, photos, light });
    taken("from before that was noted down", 200);
    taken("fewer", 100, 1500);
    expect([...bestRuns()]).toEqual(["from before that was noted down"]);
    taken("many short ones", 300, 600);
    taken("long ones", 100, 1500);
    taken("even more short ones", 400, 800);
    expect([...bestRuns()]).toEqual(["long ones"]);
  });

  it.each([
    ["keeps nothing", () => vi.stubGlobal("indexedDB", undefined)],
    ["has lost what it kept them in", () => void shelf("empty")],
  ])("stays until the page closes in a browser that %s", async (_, browser) => {
    browser();
    const { shotOf, getShots, say } = await keeper();
    await say(ended(100));
    await waitFor(() => expect([...getShots()]).toEqual([M42]));
    expect((await shotOf(M42))?.photos).toBe(100);
    expect(await shotOf(M45)).toBeNull();
  });
});
