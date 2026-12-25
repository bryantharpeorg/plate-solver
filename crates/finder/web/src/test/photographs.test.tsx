// Every photograph on the telescope's computer, on a phone that has seen none of them come: opened from wherever one is
// shown, listed night by night, and copied for when that computer is switched off.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FinishedRun } from "../api";
import { button, fresh, later, more, night, passes, press, serve, tap, type Body, type Recorded } from "./page";

fresh();

const T = night("runEnded").session.time;
const DAY = 86_400;
const H = 3600;

/** As the console lists one. Its picture is as many bytes long as it has photos. */
const finished = (run: string, target: string, photos: number, began: number, edit: Partial<FinishedRun> = {}) => ({
  // The folder is made some time after the photograph has begun.
  folder: `${run}-2`,
  run,
  target,
  target_id: target.replace(" ", ""),
  started_at: began,
  ended_at: began + 15 * photos,
  reason: "duration_limit",
  stacked: photos,
  exposure_s: 15 * photos,
  keep_subs: true,
  picture: `/api/imaging/runs/${run}-2/picture.jpg`,
  fits: `/api/imaging/runs/${run}-2/stack.fits`,
  ...edit,
});
const M42 = finished("2026-01-16T02-00-00Z-M42", "M42", 120, T - 5 * H);
const M45 = finished("2026-01-16T04-00-00Z-M45", "M45", 80, T - 3 * H, { keep_subs: false });
const M81 = finished("2026-01-16T06-00-00Z-M81", "M81", 40, T - H);

/** Nothing going on, and nothing in the console's stack. */
const morning = (edit?: (n: Recorded) => void) =>
  night("focused", (n) => {
    n.session.time = T;
    n.session["site"] = { lat_deg: 35, lon_deg: -75 };
    n.imaging["run"] = null;
    n.imaging["stack"] = null;
    edit?.(n);
  });

/** One of a night's targets, done with. */
const item = (name: string, saved_runs: string[], edit: Body = {}): Body => ({
  target: name,
  name,
  duration_s: H,
  keep_subs: true,
  stacked_s: 1500,
  stacked_subs: 100,
  runs: 1,
  failures: 0,
  done: true,
  expected_s: H,
  short: false,
  saved_runs,
  ...edit,
});
const over = (items: Body[], edit: Body = {}): Body => ({
  state: "ended",
  by: "page",
  items,
  current: null,
  rest_at_end: true,
  next: null,
  expected: [],
  night: { start: T - 8 * H, end: T + 3 * H },
  disk: { need_bytes: null, free_bytes: null },
  alerts: [],
  message: "",
  ended: { reason: "done", at: T - 60, message: "" },
  ...edit,
});

/** The whole page on a phone that has nothing yet, and what it has asked for of the pictures. */
async function open(runs: FinishedRun[], { first = morning(), plan = null as Body | null, stage = "" } = {}) {
  const at = serve(first);
  const now = { runs, lost: false, asked: [] as string[], lists: 0 };
  at.answer["/api/imaging/plan"] = () => plan;
  at.answer["/api/imaging/runs"] = () => {
    now.lists += 1;
    return { runs: now.runs };
  };
  const plain = fetch;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const it = now.runs.find(({ picture }) => url.startsWith(picture));
    if (it == null || at.down) return plain(input, init);
    now.asked.push(url);
    if (now.lost) throw new TypeError("Failed to fetch");
    return new Response(new Uint8Array(it.stacked), { headers: { "content-type": "image/jpeg" } });
  });
  localStorage.setItem("finder.begun", String(first.session.time));
  history.replaceState(null, "", `/${stage}`);
  vi.resetModules();
  const [{ Scope }, { refresh }, shots, { printOf }] = await Promise.all([
    import("../Scope"),
    import("../console"),
    import("../parts/shots"),
    import("../parts/album"),
  ]);
  await act(async () => void render(<Scope />));
  return { at, now, refresh, shots, printOf };
}

beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  URL.createObjectURL = (what) => `blob:${(what as Blob).size}`;
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    new Proxy({}, { get: () => () => ({ addColorStop: () => undefined }) }) as never,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:small");
  vi.stubGlobal("Image", function () {
    const img = document.createElement("img");
    Object.defineProperties(img, { naturalWidth: { value: 1236 }, naturalHeight: { value: 824 } });
    queueMicrotask(() => img.dispatchEvent(new Event("load")));
    return img;
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const photo = () => screen.getByRole("dialog", { name: "The photo up close" });
const words = () => photo().querySelector(".plate")!.textContent!.trim();
const picture = () => photo().querySelector("img")?.getAttribute("src");
const link = (name: string) => within(photo()).queryByRole("link", { name });
const close = () => press(within(photo()).getByRole("button", { name: "Close" }));
const caption = () => document.querySelector(".app .plate")!.textContent;

describe("after a night that nobody was awake for", () => {
  const list = () => over([item("M42", [M42.run]), item("M45", [M45.run]), item("M81", [M81.run])]);

  it("opens the picture of every target, not only of the last", async () => {
    await open([M81, M45, M42], { plan: list(), stage: "#shoot" });
    for (const [row, said, bytes] of [
      [/^M42/, "Orion Nebula, M42, from earlier tonight. 120 photos, 30 min of light.", 120],
      [/^M45/, "Pleiades, M45, from earlier tonight. 80 photos, 20 min of light.", 80],
      [/^M81/, "Bode's Galaxy, M81, from earlier tonight. 40 photos, 10 min of light.", 40],
    ] as const) {
      await press(await screen.findByRole("button", { name: row }));
      await waitFor(() => expect(picture()).toBe(`blob:${bytes}`));
      expect(words()).toBe(said);
      await close();
    }
  });

  it("gives what is needed to save it and to finish it on a computer", async () => {
    await open([M45, M42], { plan: list(), stage: "#shoot" });
    await press(await screen.findByRole("button", { name: /^M42/ }));
    await waitFor(() => expect(link("Save picture")!.getAttribute("href")).toBe("blob:120"));
    expect(link("Save picture")!.getAttribute("download")).toBe("Orion-Nebula-M42.jpg");
    expect(link("Save FITS")!.getAttribute("href")).toBe(M42.fits);
    expect(photo().textContent).toContain(`On the telescope's computer, with every photo: runs/${M42.folder}`);
    await close();
    await press(screen.getByRole("button", { name: /^M45/ }));
    await waitFor(() => expect(picture()).toBe("blob:80"));
    expect(photo().textContent).toContain(`On the telescope's computer: runs/${M45.folder}`);
  });

  it("shows it small until it has come whole, and asks again where it was lost on the way", async () => {
    const { now } = await open([M42], { plan: list(), stage: "#shoot" });
    now.lost = true;
    const row = await screen.findByRole("button", { name: /^M42/ });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await act(async () => void fireEvent.click(row));
    expect(picture()).toBe(`${M42.picture}?width=160`);
    expect(words()).toBe("Orion Nebula, M42, from earlier tonight. 120 photos, 30 min of light.");
    // Nobody is to save that in place of the picture.
    expect(photo().querySelector("a[download$='.jpg']")!.getAttribute("href")).toBeNull();
    now.lost = false;
    await act(async () => void (await vi.advanceTimersByTimeAsync(5100)));
    expect(picture()).toBe("blob:120");
  });

  it("leaves a row alone whose picture is nowhere", async () => {
    await open([M42], { plan: list(), stage: "#shoot" });
    await screen.findByRole("button", { name: /^M42/ });
    expect(screen.queryByRole("button", { name: /^M45/ })).toBeNull();
  });
});

describe("a mosaic's panels", () => {
  const names = ["M42 19' E", "M42", "M42 19' W"];
  /** The west one goes first, and the east one got nothing. */
  const runs = [
    finished("2026-01-16T03-00-00Z-M42-19--W", names[2]!, 60, T - 4 * H),
    finished("2026-01-16T04-00-00Z-M42", names[1]!, 90, T - 3 * H),
  ];
  const mosaic = () =>
    over(
      names.map((name, i) =>
        item(name, i === 0 ? [] : [runs[2 - i]!.run], {
          panel: { mosaic: 0, number: i + 1 },
          ...(i === 0 && { stacked_s: 0, stacked_subs: 0, failures: 2 }),
        }),
      ),
      {
        mosaics: [
          {
            name: "M42",
            columns: 3,
            rows: 1,
            step_arcmin: 19,
            covers_arcmin: [57, 19],
            panels: [0, 1, 2],
            request: { target: "M42", duration_s: H, mosaic: { columns: 3, rows: 1, step_arcmin: 19 } },
          },
        ],
      },
    );
  const panels = () => within(screen.getByRole("group", { name: "Panels" }));

  it("each open with a tap on the map of them, by their own names", async () => {
    await open(runs, { plan: mosaic(), stage: "#shoot" });
    await press(await screen.findByRole("button", { name: /^M42 mosaic/ }));
    await waitFor(() => expect(panels().getAllByRole("button")).toHaveLength(2));
    expect(caption()).toMatch(/Tap a panel to look closer\.$/);
    await press(panels().getByRole("button", { name: /^Panel 1 of 3, / }));
    await waitFor(() => expect(picture()).toBe("blob:60"));
    expect(words()).toBe("M42, panel 1 of 3, from earlier tonight. 60 photos, 15 min of light.");
    expect(link("Save picture")!.getAttribute("download")).toBe("M42-panel-1-of-3.jpg");
    await close();
    await press(panels().getByRole("button", { name: /^Panel 2 of 3, / }));
    await waitFor(() => expect(words()).toMatch(/^M42, panel 2 of 3, /));
  });

  it("are kept whole, and never take the place of the target's own picture", async () => {
    const { shots, printOf } = await open(runs, { plan: mosaic() });
    await waitFor(() => expect([...shots.getShots()].sort()).toEqual(runs.map(({ run }) => run)), { timeout: 8000 });
    expect(await shots.shotOf(runs[0]!.run)).toMatchObject({ target: "M42", name: "M42, panel 1 of 3", photos: 60 });
    expect(printOf("M42")).toBeNull();
  });

  it("are known by their neighbours once their list is gone, and the target itself is not one of them", async () => {
    const beside = [
      finished("2026-01-16T03-00-00Z-M42-9-5--W", "M42 9.5' W", 200, T - 4 * H),
      finished("2026-01-16T04-00-00Z-M42-9-5--E", "M42 9.5' E", 200, T - 3 * H),
    ];
    const { shots, printOf } = await open([...beside, M42]);
    await more(/^Telescope computer/, "Photographs");
    expect(screen.getAllByText("One panel of M42")).toHaveLength(2);
    expect(within(screen.getByRole("dialog")).getAllByText("Orion Nebula, M42")).toHaveLength(1);
    await tap("Done");
    await waitFor(() => expect(shots.getShots().size).toBe(3), { timeout: 8000 });
    expect(printOf("M42")!.run).toBe(M42.run);
  });
});

describe("the copies on this phone", () => {
  it("are fetched one after another, and are what there is once the telescope's computer is off", async () => {
    const poor = { ...M42, run: "poor", stacked: 20, exposure_s: 300, picture: "/poor", started_at: T - 3 * DAY };
    const { at, now, shots, printOf } = await open([M45, M42, { ...poor, ended_at: T - 3 * DAY + 300 }]);
    await waitFor(() => expect(shots.getShots().size).toBe(2), { timeout: 8000 });
    expect(now.asked).toEqual([M45.picture, M42.picture]);
    expect(printOf("M42")).toMatchObject({ url: "data:small", photos: 120, light: 1800, run: M42.run });
    // While it answers, they are with the rest of what it has.
    await tap(/^More(\.|$)/);
    expect(screen.queryByRole("button", { name: "Photographs" })).toBeNull();
    at.down = true;
    await press(await screen.findByRole("button", { name: "Photographs" }, { timeout: 9000 }));
    const rows = within(screen.getByRole("dialog", { name: "Photographs" })).getAllByRole("button", { name: /photos/ });
    expect(rows.map((row) => row.querySelector("b")!.textContent)).toEqual(["Pleiades, M45", "Orion Nebula, M42"]);
    // A small one that the browser has not kept either is made of the copy.
    fireEvent.error(rows[1]!.querySelector("img")!);
    await waitFor(() => expect(rows[1]!.querySelector("img")!.getAttribute("src")).toBe("blob:120"));
    await press(rows[1]!);
    await waitFor(() => expect(picture()).toBe("blob:120"));
    expect(link("Save picture")).not.toBeNull();
    expect(link("Save FITS")).toBeNull();
  });

  it("put your own picture on the page to choose on, on a second phone too", async () => {
    const old = { started_at: T - 9 * DAY, ended_at: T - 9 * DAY + 1800 };
    const { now } = await open([{ ...M42, ...old }], { stage: "#choose/M42" });
    await waitFor(() => expect(caption()).toMatch(/^Taken .+\. Tap to look closer\.$/), { timeout: 8000 });
    expect(now.asked).toEqual([M42.picture]);
    await tap("Look closer");
    await waitFor(() => expect(picture()).toBe("blob:120"));
  });

  it("are of the best of each target and of the last day, and of nothing else", async () => {
    const before = (it: FinishedRun, days: number, edit: Partial<FinishedRun>) => ({
      ...it,
      ...edit,
      started_at: T - days * DAY,
      ended_at: T - days * DAY + 60,
    });
    const poor = before(M42, 3, { run: "poor", stacked: 20, exposure_s: 300, picture: "/poor" });
    const good = before(M42, 5, { run: "good", stacked: 400, exposure_s: 6000, picture: "/good" });
    const spot = before(M42, 6, { run: "spot", target: "05h33m00.0s -05d03m00s", picture: "/spot" });
    const { now, shots } = await open([M45, poor, good, spot]);
    await waitFor(() => expect(shots.getShots().size).toBe(2), { timeout: 8000 });
    await later(2500);
    expect(now.asked).toEqual([M45.picture, "/good"]);
  });

  it("wait while the telescope moves, and while something lies over the page", async () => {
    const moving = morning((n) => {
      n.session["goto"] = night("going").session["goto"];
      n.session["mount"] = { ...(n.session["mount"] as Body), moving: true };
    });
    const { at, now } = await open([M42], { first: moving });
    await later(1500);
    expect(now.asked).toEqual([]);
    await tap(/^More(\.|$)/);
    await passes(at, 5, (n) => {
      n.session["goto"] = null;
      Object.assign(n.session["mount"] as Body, { moving: false });
    });
    await later(1500);
    expect(now.asked).toEqual([]);
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(now.asked).toEqual([M42.picture]), { timeout: 8000 });
  });

  it("make way for the finished one where the phone went to sleep before the last photos", async () => {
    const { shots, printOf } = await open([M42]);
    await act(() =>
      shots.keepShot({
        run: M42.run,
        target: "M42",
        folder: "runs/x",
        at: T - 4 * H,
        photos: 64,
        light: 960,
        jpeg: new ArrayBuffer(64),
      }),
    );
    const { lookCloser } = await import("../parts/Closer");
    await act(async () => lookCloser("M42", M42.run));
    await waitFor(() => expect(picture()).toBe("blob:120"));
    expect(words()).toMatch(/120 photos, 30 min of light\.$/);
    await close();
    await waitFor(async () => expect((await shots.shotOf(M42.run))!.photos).toBe(120), { timeout: 8000 });
    expect(printOf("M42")!.photos).toBe(120);
  });
});

describe("when the list is asked for", () => {
  it("is on opening, on coming back to the front and when a photograph has ended, not every second", async () => {
    const { at, now } = await open([M42], { first: night("runStacking") });
    await waitFor(() => expect(now.lists).toBe(1));
    for (let i = 0; i < 3; i += 1) await passes(at, 1);
    expect(now.lists).toBe(1);
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await waitFor(() => expect(now.lists).toBe(2));
    now.runs = [M45, M42];
    at.now = night("runEnded");
    await passes(at, 1);
    await waitFor(() => expect(now.lists).toBe(3));
    const { getRuns } = await import("../parts/runs");
    await waitFor(() => expect(getRuns()).toHaveLength(2));
  });

  it.each([
    ["no such list", () => new Response("no", { status: 404 })],
    ["something else", () => ({ state: "ready" })],
  ])("does no harm where the console has %s", async (_, answer) => {
    const { at } = await open([]);
    at.answer["/api/imaging/runs"] = answer;
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await more(/^Telescope computer/);
    expect(screen.queryByRole("button", { name: "Photographs" })).toBeNull();
  });
});

describe("the list of them all", () => {
  const plain: FinishedRun = {
    ...finished("2026-01-14T03-00-00Z-NGC-281", "NGC-281", 30, T - 2 * DAY),
    folder: "2026-01-14T03-00-00Z-NGC-281",
    run: undefined,
    target_id: undefined,
  };
  const bare: FinishedRun = { ...plain, folder: "2025-12-01T03-00-00Z", target: undefined, started_at: T - 46 * DAY };

  it("is behind the dots, by night with the newest first, and each of them opens", async () => {
    await open([M45, M42, plain, bare]);
    await more(/^Telescope computer/, "Photographs");
    const sheet = within(screen.getByRole("dialog", { name: "Photographs" }));
    const nights = sheet.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(nights).toHaveLength(3);
    expect(nights[0]).toBe("Tonight");
    expect(nights[1]).toMatch(/day$/);
    expect(nights[2]).toMatch(/(30 November|November 30)/);
    const rows = [...document.querySelectorAll<HTMLElement>(".over .row")];
    expect(rows.map((row) => row.querySelector("b")!.textContent)).toEqual([
      "Pleiades, M45",
      "Orion Nebula, M42",
      "Pacman Nebula, NGC 281",
      "This spot",
    ]);
    expect(rows[1]!.textContent).toMatch(/\d+:\d\d\s?([AP]M)?120 photos, 30 min$/);
    for (const img of document.querySelectorAll(".over .list img")) expect(img.getAttribute("loading")).toBe("lazy");
    expect(rows[2]!.querySelector("img")!.getAttribute("src")).toBe(`${plain.picture}?width=160`);

    await press(rows[2]!);
    await waitFor(() => expect(picture()).toBe("blob:30"));
    expect(words()).toMatch(/^Pacman Nebula, NGC 281, from \w+day\. 30 photos/);
    // Back leads to the list again.
    await close();
    expect(screen.getByRole("dialog", { name: "Photographs" })).toBeTruthy();
    await press(button("Done"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
