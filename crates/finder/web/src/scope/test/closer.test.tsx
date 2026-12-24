// The photograph up close, and how it stays on the phone when the console has the next one.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ImagingView, PlanView } from "../../api";
import type { Shot } from "../parts/shots";
import { fresh, headline, more, night, press, serve, tap, type Body, type Recorded } from "./page";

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

/** A list has gone on from there to M45: still on its way, or with its first photos. */
const onToM45 = (state: "slewing" | "stacking") =>
  night("runStacking", (n) => {
    n.session.time = T + 60;
    const run = n.imaging["run"] as Body;
    Object.assign(run, { id: M45, by: "plan", state, target: { ...(run["target"] as Body), id: "M45", name: "M45" } });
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

/** As much of a browser's own store as the page asks of it. It outlives the page. */
function shelf(...first: Shot[] | ["empty"]) {
  const rows = new Map(first.flatMap((shot) => (shot === "empty" ? [] : [[shot.run, shot]])));
  const shots = {
    put: (shot: Shot) => ({ result: rows.set(shot.run, shot) && shot.run }),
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
      queueMicrotask(() => opening.onsuccess());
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
const album = (prints: Record<string, { photos: number; at: number; run?: string }>) => {
  const small = Object.entries(prints).map(([id, print]) => [id, { url: `data:,${id}`, w: 720, h: 478, ...print }]);
  localStorage.setItem("finder.album", JSON.stringify(Object.fromEntries(small)));
};

/** What the console draws, as many bytes long as it has photos, and each time that it was asked for it. */
function pictures() {
  const plain = fetch;
  const at = {
    asked: [] as number[],
    draw: async (photos: number) =>
      new Response(new Uint8Array(photos), { headers: { "content-type": "image/jpeg" } }) as Response,
  };
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const photos = /preview\.jpg\?n=(\d+)/.exec(String(input))?.[1];
    if (photos == null) return plain(input, init);
    at.asked.push(Number(photos));
    return at.draw(Number(photos));
  });
  return at;
}

beforeEach(() => {
  URL.createObjectURL = (what) => `blob:${(what as Blob).size}`;
  URL.revokeObjectURL = () => undefined;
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
const picture = () => within(photo()).getByRole<HTMLImageElement>("img").getAttribute("src");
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
    await waitFor(() => expect(photo().textContent).toContain(`On the telescope's computer: ${LIES}`));
    const fits = within(photo()).getByRole("link", { name: "Save FITS" });
    expect(fits.getAttribute("href")).toBe("/api/imaging/stack/stack.fits");
    // The same file under the same name on the page itself.
    await tap("Close");
    const plain = await screen.findByRole("link", { name: "Save picture" });
    expect(plain.getAttribute("download")).toBe("Orion-Nebula-M42.jpg");
  });

  it("says so where it was asked for in the chat", async () => {
    const first = going(100);
    (first.imaging["run"] as Body)["by"] = "mcp";
    await open(first);
    expect(caption()).toBe("Orion Nebula, M42, asked for in the chat. Tap to look closer.");
  });

  it("stays when a list goes on to its next target, with Stop at hand while the telescope moves", async () => {
    shelf();
    album({ M42: { photos: 100, at: T, run: M42 } });
    const { at, next } = await open(ended(100));
    await tap("Look closer");
    const shown: (string | null)[] = [];
    const watch = new MutationObserver(() => shown.push(picture()));
    watch.observe(within(photo()).getByRole("img"), { attributes: true, attributeFilter: ["src"] });
    await next(onToM45("slewing"));
    const halt = await within(photo()).findByRole("button", { name: "Stop the telescope" });
    await waitFor(() => expect(picture()).toBe("blob:100"));
    // The large one stayed until the one kept here had come. The small one was never on show.
    expect(shown).toEqual(["blob:100"]);
    watch.disconnect();
    expect(words()).toBe("Orion Nebula, M42, from earlier tonight. 100 photos, 25 min of light.");
    expect(photo().textContent).toContain(LIES);
    // That address gives the last one's no more.
    expect(within(photo()).queryByRole("link")).toBeNull();
    await next(onToM45("stacking"));
    await waitFor(() => expect(within(photo()).getByRole("link").getAttribute("href")).toBe("blob:100"));
    expect(within(photo()).queryByRole("button", { name: "Stop the telescope" })).toBeNull();
    expect(words()).toMatch(/^Orion Nebula, M42, from earlier tonight\./);
    await next(onToM45("slewing"));
    await press(await within(photo()).findByRole("button", { name: "Stop the telescope" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(at.told.some((order) => /DELETE|stop/.test(order))).toBe(true);
    expect(halt.isConnected).toBe(false);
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

  it("goes in where it is tapped twice, and out again", async () => {
    await open(going(100));
    await tap("Look closer");
    const img = within(photo()).getByRole("img");
    const place = () =>
      /translate\((.+?)px, (.+?)px\).*? scale\((.+?)\)/.exec(img.style.transform)!.slice(1).map(Number);
    /** Another copy of it has come, so large. */
    const load = (w: number, h: number) => {
      Object.defineProperties(img, {
        naturalWidth: { value: w, configurable: true },
        naturalHeight: { value: h, configurable: true },
      });
      fireEvent.load(img);
    };
    load(1648, 1094);
    const [, , fit] = place();
    // It fills the screen, whole pixels or not, and so does a small copy of it.
    expect(fit).toBeCloseTo(Math.max(innerWidth / 1648, innerHeight / 1094));
    fireEvent.doubleClick(photo(), { clientX: innerWidth / 2 + 100, clientY: innerHeight / 2 - 50 });
    // What was under the finger still is.
    expect(place()).toEqual([expect.closeTo(-140), expect.closeTo(70), expect.closeTo(fit! * 2.4)]);
    load(824, 547);
    expect(place()).toEqual([expect.closeTo(-140), expect.closeTo(70), expect.closeTo(fit! * 4.8)]);
    fireEvent.doubleClick(photo(), { clientX: 10, clientY: 10 });
    expect(place()[2]).toBeCloseTo(fit! * 2);
    // Never beyond its edge.
    fireEvent.wheel(photo(), { deltaY: -400, clientX: 0, clientY: 0 });
    fireEvent.pointerDown(photo(), { pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(photo(), { pointerId: 1, clientX: 9000, clientY: 9000 });
    const [x, y, s] = place();
    expect([x, y]).toEqual([expect.closeTo((824 * s! - innerWidth) / 2), expect.closeTo((547 * s! - innerHeight) / 2)]);
  });

  it("goes in as far as two fingers open, but no farther than there is something to see", async () => {
    await open(going(100));
    await tap("Look closer");
    const img = within(photo()).getByRole("img");
    const scale = () => Number(/scale\((.+?)\)/.exec(img.style.transform)![1]);
    const of = (value: number) => ({ value, configurable: true });
    Object.defineProperties(img, { naturalWidth: of(1648), naturalHeight: of(1094) });
    fireEvent.load(img);
    const fit = scale();
    const finger = (what: "pointerDown" | "pointerMove" | "pointerUp", pointerId: number, clientX: number) =>
      fireEvent[what](photo(), { pointerId, clientX, clientY: 300 });
    finger("pointerDown", 1, 400);
    finger("pointerDown", 2, 500);
    finger("pointerMove", 2, 600);
    expect(scale()).toBeCloseTo(fit * 2);
    finger("pointerUp", 2, 600);
    // One finger alone moves it.
    finger("pointerMove", 1, 350);
    expect(scale()).toBeCloseTo(fit * 2);
    fireEvent.wheel(photo(), { deltaY: -9000 });
    expect(scale()).toBeCloseTo(6);
    fireEvent.wheel(photo(), { deltaY: 9000 });
    expect(scale()).toBeCloseTo(fit / 2);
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
  afterEach(() => vi.useRealTimers());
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

  it.each([
    ["M42", { photos: 412, at: T - 9 * DAY, run: "gone" }, "Orion Nebula, M42, from Jan 6. 412 photos."],
    // From before whole ones were kept.
    ["M45", { photos: 1, at: T }, "Pleiades, M45, from last night. 1 photo."],
  ])("shows the small copy of %s where the whole one is not here, and says so", async (id, print, said) => {
    shelf();
    album({ [id]: print });
    await open(tonight(), { stage: `#choose/${id}` });
    await tap("Look closer");
    expect(picture()).toBe(`data:,${id}`);
    expect(words()).toBe(`${said} Only this small copy is left.`);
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
    const plan = { ...list(item("M42", { saved_runs: [M42] })), current: null };
    await open(ended(12), { plan });
    await waitFor(() => expect(row(/^M42/)).toBeTruthy());
    await press(row(/^M42/)!);
    expect(words()).toMatch(/^Orion Nebula, M42\. 12 photos/);
  });

  it("has no picture of a mosaic, only of its panels", async () => {
    const { tonightsRows } = await import("../several");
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
    serve(night("focused"));
    const console_ = pictures();
    vi.resetModules();
    const [{ setNight, useNight }, shots] = await Promise.all([import("../console"), import("../parts/shots")]);
    const Keeper = () => {
      shots.useKeeper(useNight());
      return null;
    };
    render(<Keeper />);
    const say = (n: Recorded) =>
      act(async () => setNight({ now: n.session.time, imaging: n.imaging as unknown as ImagingView }));
    return { ...shots, console_, say };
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
    expect(rest).toEqual({ run: M42, target: "M42", folder: LIES, at, photos: 100, light: 1500 });
    expect(jpeg.byteLength).toBe(100);
    expect(rows.size).toBe(1);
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
    vi.useRealTimers();
  });

  it("is not a mosaic's panel beside its target", async () => {
    const rows = shelf();
    const { console_, say } = await keeper();
    const panel = (name: string) =>
      night("runEnded", (n) => {
        const run = n.imaging["run"] as Body;
        run["target"] = { ...(run["target"] as Body), name };
      });
    await say(panel("M42 19' W"));
    expect(console_.asked).toEqual([]);
    await say(ended(8));
    await waitFor(() => expect(rows.size).toBe(1));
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
