// A mosaic from the first tap to the last: its panels chosen, put on tonight's list, followed, and gone on with on
// another night.
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlanMosaicRequest, PlanRequestItem } from "../api";
import { clock } from "../words";
import {
  button,
  fresh,
  headline,
  later,
  more,
  night,
  open,
  passes,
  poke,
  press,
  stop,
  tap,
  toList,
  type Body,
  type Recorded,
} from "./page";

fresh();
beforeEach(() => vi.stubGlobal("scrollTo", () => {}));

const H = 3600;
/** 8:35 PM on a December evening in the east of the United States: M42 is up till four, M81 till dawn. */
const T = Date.UTC(2026, 11, 23, 1, 35) / 1000;
const tonight = (n: Recorded, at = T) => {
  n.session.time = at;
  n.session["site"] = { lat_deg: 35, lon_deg: -75 };
  n.imaging["relation"] = { field: { width_arcsec: 2706, height_arcsec: 1806 } };
  n.imaging["focus"] = { unit: "px", aid: undefined, record: { tonight: { value: 3, at } } };
  for (const step of (n.setup as { steps: Body[] }).steps)
    if (["equipment", "first_solve", "imaging_focus"].includes(String(step["id"]))) step["state"] = "done";
};
const evening = (edit: (n: Recorded) => void = () => {}, at = T) =>
  night("focused", (n) => {
    tonight(n, at);
    n.imaging["run"] = null;
    edit(n);
  });

/** How the console names a panel: by how far it is from the middle one. */
const placed = (name: string, { columns, rows, step_arcmin: step = 19 }: PlanMosaicRequest, i: number) => {
  const [x, y] = [((i - 1) % columns) - (columns - 1) / 2, (rows - 1) / 2 - Math.floor((i - 1) / columns)];
  const off = (v: number, more: string, less: string) =>
    v === 0 ? "" : ` ${Math.abs(v) * step}' ${v > 0 ? more : less}`;
  return `${name}${off(x, "W", "E")}${off(y, "N", "S")}`;
};

/** What the page asked for last. A question of how a mosaic would lie (101 FR-023) goes by what follows its path. */
let url = "";
const question = () => new URL(url, "http://console").searchParams;
function listen() {
  const serve = globalThis.fetch;
  if ("heard" in serve) return;
  const heard = (input: RequestInfo | URL, init?: RequestInit) => {
    url = String(input);
    return serve(input, init);
  };
  vi.stubGlobal("fetch", Object.assign(heard, { heard: true }));
}

/** What the console answers to it: squares of 19′ at the angle 0, for as long as it knows no angle. */
function laid(asked = question(), angle_deg = 0, step_arcmin = [19, 19], turn_deg?: number) {
  const [columns, rows, from] = ["columns", "rows", "from"].map((k) => Number(asked.get(k))) as [
    number,
    number,
    number,
  ];
  const covers_arcmin = [columns * step_arcmin[0]!, rows * step_arcmin[1]!].map((v) => Math.round(v * 10) / 10);
  const grid = { angle_deg, step_arcmin, fixed: false, ...(turn_deg != null && { turn_deg }) };
  const until = Number(asked.get("until") ?? from + H);
  return { target: asked.get("target"), columns, rows, from, until, grid, covers_arcmin };
}

/** A list the way the console keeps it: each panel an item of its own, the west ones first, four minutes to get there. */
function planOf(asked: PlanRequestItem[], from: number, more: Body = {}): Body {
  const items: Body[] = [];
  const mosaics: Body[] = [];
  const order: number[] = [];
  const add = (target: string, item: PlanRequestItem, duration_s: number, panel?: Body) =>
    items.push({
      ...item,
      target,
      name: target,
      duration_s,
      stacked_s: 0,
      stacked_subs: 0,
      runs: 0,
      failures: 0,
      saved_runs: [],
      done: false,
      short: false,
      expected_s: duration_s,
      ...(panel && { panel }),
    }) - 1;
  for (const { mosaic, ...item } of asked as (PlanRequestItem & { mosaic?: PlanMosaicRequest })[]) {
    const all = "duration_s" in item ? item.duration_s! : 2 * H;
    if (mosaic == null) {
      order.push(add(item.target, item, all));
      continue;
    }
    const { columns, rows, half, stars_only, leave_out, step_arcmin, grid } = mosaic;
    const panels = Array.from({ length: columns * rows }, (_, k) => {
      const i = k + 1;
      if (leave_out?.includes(i)) return null;
      const share = half?.includes(i) ? all / 2 : stars_only?.includes(i) ? Math.max(300, all / 4) : all;
      return add(placed(item.target, mosaic, i), item, share, { mosaic: mosaics.length, number: i });
    });
    order.push(
      ...panels
        .flatMap((at, k) => (at == null ? [] : { at, k }))
        .sort((a, b) => (b.k % columns) - (a.k % columns) || b.k - a.k)
        .map(({ at }) => at),
    );
    const request = { ...item, mosaic };
    // As the console says it (101 FR-008): a step only where one was typed, and a grid for every mosaic.
    const step = grid?.step_arcmin ?? [step_arcmin ?? 19, step_arcmin ?? 19];
    mosaics.push({
      name: item.target,
      columns,
      rows,
      ...(step_arcmin != null && { step_arcmin }),
      grid: { angle_deg: grid?.angle_deg ?? 0, step_arcmin: step, fixed: step_arcmin != null || grid != null },
      covers_arcmin: [columns * step[0]!, rows * step[1]!],
      panels,
      request,
    });
  }
  const expected = order.map((item) => {
    const start = from;
    from += 240 + (items[item]!["duration_s"] as number);
    return { item, start, stacking_from: start + 240, end: from, until: "share" };
  });
  const disk = { need_bytes: 9e9, free_bytes: 9e11 };
  const same = { state: "ready", by: "page", rest_at_end: true, disk, message: "", alerts: [] };
  return { ...same, items, mosaics, expected, ...more };
}

/** The page, with a console that keeps a night's list the way the real one does, and may have one already. */
async function begin(first: Recorded, plan: Body | null = null, more: Record<string, () => unknown> = {}) {
  const kept = { plan, asked: [] as PlanRequestItem[] };
  let at!: Awaited<ReturnType<typeof open>>;
  const answer = {
    "/api/imaging/plan": () => {
      listen();
      return kept.plan;
    },
    "/api/imaging/plan/mosaic": () => laid(),
    "PUT /api/imaging/plan": () => {
      const said = at.told.at(-1)!;
      kept.asked = (JSON.parse(said.slice(said.indexOf("{"))) as { items: PlanRequestItem[] }).items;
      const rest_at_end = kept.plan?.["state"] !== "ready" || kept.plan["rest_at_end"];
      return (kept.plan = kept.asked.length > 0 ? planOf(kept.asked, at.now.session.time, { rest_at_end }) : null);
    },
    "PUT /api/imaging/plan/rest_at_end": () =>
      (kept.plan = { ...kept.plan, rest_at_end: at.told.at(-1)!.includes("true") }),
    "POST /api/imaging/plan/start": () => {
      const rest_at_end = kept.plan!["state"] === "ended" || kept.plan!["rest_at_end"];
      return (kept.plan = { ...kept.plan, state: "running", rest_at_end, current: null, ended: null });
    },
    ...more,
  };
  at = await open(first, { answer });
  return { at, kept };
}

const row = (name: RegExp) => screen.getByRole("button", { name });
const line = () => document.querySelector("header.say p")!.textContent;
const panel = (i: number) => button(new RegExp(`^Panel ${i},`));
const gets = (i: number) =>
  panel(i)
    .getAttribute("aria-label")!
    .replace(/^Panel \d+, /, "");
const starts = (told: string[]) => told.filter((t) => t.includes("/start"));

/** From the list of targets to the mosaic of M42. */
async function chosen(edit?: (n: Recorded) => void) {
  const { at, kept } = await begin(evening(edit));
  await waitFor(() => expect(row(/^Orion Nebula/)).toBeTruthy());
  await press(row(/^Orion Nebula/));
  await tap(/^Choose M42/);
  await tap(/^Mosaic/);
  // The panels are there once the console has said how they would lie.
  await waitFor(() => expect(screen.getByText(/^Mosaic of \d+ panels,/)).toBeTruthy());
  return { at, kept };
}

describe("choosing a mosaic's panels", () => {
  it("is one row on a target's page, and begins with what the target takes", async () => {
    const { at } = await chosen();
    expect(headline()).toBe("Orion Nebula M42");
    expect(screen.getAllByRole("button", { name: /^Panel \d,/ })).toHaveLength(9);
    expect(line()).toMatch(/^All 9 are done by \d+:\d\d\s[AP]M\. Tap one to give it less time, or to leave it out\.$/);
    expect(screen.getByText("Mosaic of 9 panels, at least 57′ × 57′ clean")).toBeTruthy();
    // Only looked at so far.
    expect(at.told).toEqual([]);
  });

  it("gives a panel less with every tap, and says what one left out does to the picture", async () => {
    await chosen();
    const all = gets(1);
    const seen = [];
    for (let i = 0; i < 4; i += 1) {
      await press(panel(1));
      seen.push(gets(1));
    }
    expect(seen).toEqual([expect.stringMatching(/min$/), expect.stringMatching(/min$/), "Out", all]);
    expect(parseInt(seen[0]!)).toBe(parseInt(all) / 2);
    for (let i = 0; i < 3; i += 1) await press(panel(1));
    expect(line()).toMatch(/^One left out leaves a hole\. The other 8 are done by /);
    expect(screen.getByText("Mosaic of 8 panels, at least 57′ × 57′ clean")).toBeTruthy();
  });

  it("takes more or fewer of them, no more than a night's list holds", async () => {
    await chosen();
    await tap("One column more");
    expect(screen.getAllByRole("button", { name: /^Panel/ })).toHaveLength(12);
    await tap("One row more");
    await tap("One column more");
    expect(screen.getAllByRole("button", { name: /^Panel/ })).toHaveLength(20);
    expect(button("One column more").hasAttribute("disabled")).toBe(true);
    expect(button("One row more").hasAttribute("disabled")).toBe(true);
    for (let i = 0; i < 4; i += 1) await tap("One column less");
    expect(screen.getAllByRole("button", { name: /^Panel/ })).toHaveLength(4);
    for (let i = 0; i < 2; i += 1) await tap("One row less");
    // Two are the least that makes one.
    expect(screen.getAllByRole("button", { name: /^Panel/ })).toHaveLength(2);
    expect(button("One row less").hasAttribute("disabled")).toBe(true);
  });

  it("says how many of them fit when not all do, and what to do when not even one does", async () => {
    // M42 is low in three quarters of an hour.
    history.replaceState(null, "", "/#mosaic/M42");
    await begin(evening(undefined, T + 6.5 * H));
    await waitFor(() => expect(line()).toMatch(/^[45] of the 9 fit tonight\. The rest can wait for another night\.$/));
    for (let i = 0; i < 9 && !/^None/.test(line()!); i++) await tap("More time for each");
    expect(line()).toBe("None of them fits tonight. Give each less time.");
    await tap("Less time for each");
    expect(line()).toBe("1 of the 9 fits tonight. The rest can wait for another night.");
  });

  it("says that it is too low when there is no time left to begin, and not that others have it", async () => {
    // Five minutes before M42 is too low.
    history.replaceState(null, "", "/#mosaic/M42");
    await begin(evening(undefined, T + 7.42 * H));
    await waitFor(() => expect(line()).toBe("It's too low for the rest of tonight."));
  });

  it("can be made smaller when the list has no room for it, and not larger", async () => {
    const { kept } = await chosen();
    await press(panel(5));
    // A large one was planned on the laptop meanwhile.
    const mosaic = { columns: 4, rows: 4, step_arcmin: 19 };
    kept.plan = planOf([{ target: "M31", keep_subs: true, duration_s: 600, mosaic }] as PlanRequestItem[], T);
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => expect(button("One column more").hasAttribute("disabled")).toBe(true));
    expect(screen.getAllByRole("button", { name: /^Panel/ })).toHaveLength(9);
    expect(button("One row more").hasAttribute("disabled")).toBe(true);
    await tap("One column less");
    await tap("One row less");
    expect(screen.getAllByRole("button", { name: /^Panel/ })).toHaveLength(4);
  });

  it("goes back to one frame, and finds the panels as they were", async () => {
    await chosen();
    await press(panel(3));
    const was = gets(3);
    await tap("Just one frame");
    expect(headline()).toBe("Orion Nebula M42");
    await tap(/^Mosaic/);
    expect(gets(3)).toBe(was);
  });

  it("is not for a planet, nor before the size of the frame is known", async () => {
    localStorage.clear();
    await begin(evening((n) => void (n.imaging["relation"] = null)));
    await waitFor(() => expect(row(/^Orion Nebula/)).toBeTruthy());
    await press(row(/^Orion Nebula/));
    await tap(/^Choose M42/);
    expect(headline()).toBe("Orion Nebula M42");
    // That it can be done is said all the same, and what it waits for.
    const later = screen.getByRole<HTMLButtonElement>("button", { name: /^Mosaic/ });
    expect([later.textContent, later.disabled]).toEqual(["MosaicAfter the first photo", true]);
    const { visit } = await import("../place");
    await act(async () => visit("choose", "Saturn"));
    await waitFor(() => expect(headline()).toMatch(/^Saturn/));
    expect(screen.queryByRole("button", { name: /^Mosaic/ })).toBeNull();
  });

  it("goes by the frame that was measured last while the camera is off, not when it is on and knows of none", async () => {
    localStorage.setItem("finder.frame", "[45.1,30.1]");
    history.replaceState(null, "", "/#choose/M42");
    const { at } = await begin(evening((n) => void Object.assign(n.imaging, { state: "off", relation: null })));
    await waitFor(() => expect(screen.getByText("Camera frame")).toBeTruthy());
    // Another camera, or the same one in other optics: its first photo measures it again.
    at.now = evening((n) => void (n.imaging["relation"] = null));
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => expect(screen.getByText(/^Star chart\. The first photo will measure/)).toBeTruthy());
    expect(screen.getByRole<HTMLButtonElement>("button", { name: /^Mosaic/ }).disabled).toBe(true);
    expect(localStorage.getItem("finder.frame")).toBeNull();
  });
});

describe("what an older page kept under the name of the frame", () => {
  it.each(['"orion2.jpg"', "[45.1]", "[0,0]", '["a","b"]', "{", "null"])("is not one: %s", async (kept) => {
    localStorage.setItem("finder.frame", kept);
    history.replaceState(null, "", "/#choose/M42");
    await begin(evening((n) => void Object.assign(n.imaging, { state: "no_link", relation: null })));
    await waitFor(() => expect(headline()).toBe("Orion Nebula M42"));
    expect(screen.getByText(/^Star chart/)).toBeTruthy();
    expect(screen.queryByText("Camera frame")).toBeNull();
  });
});

describe("a mosaic on tonight's list", () => {
  async function planned() {
    const made = await chosen();
    for (let i = 0; i < 3; i += 1) await press(panel(1));
    await press(panel(3));
    await tap("Plan it for tonight");
    await waitFor(() => expect(made.kept.plan).not.toBeNull());
    return made;
  }

  it("is told to the console as one target, and started with one button", async () => {
    const { at, kept } = await planned();
    expect(kept.asked).toEqual([
      {
        target: "M42",
        mosaic: { columns: 3, rows: 3, half: [3], leave_out: [1] },
        keep_subs: true,
        duration_s: expect.any(Number),
      },
    ]);
    expect(headline()).toMatch(/^M42 mosaic, until \d/);
    expect(row(/^Orion Nebula/).textContent).toMatch(/8 panels/);
    await tap("Start the night");
    await waitFor(() => expect(starts(at.told)).toEqual(["POST /api/imaging/plan/start"]));
    expect(kept.asked).toHaveLength(1);
  });

  it("has its time changed for every panel, and its panels on their own page", async () => {
    const { kept } = await planned();
    const each = () => (kept.asked[0] as { duration_s: number }).duration_s;
    const before = each();
    await press(button(/^Less time for M42/));
    await waitFor(() => expect(each()).toBeLessThan(before));
    await tap("Change the panels");
    expect(headline()).toBe("Orion Nebula M42");
    expect(gets(1)).toBe("Out");
    await press(panel(1));
    await tap("Tonight's list");
    await waitFor(() => expect(kept.asked[0]).toMatchObject({ mosaic: { half: [3] } }));
    expect((kept.asked[0] as { mosaic: PlanMosaicRequest }).mosaic.leave_out).toBeUndefined();
  });

  it("stands beside other targets, each with its own row", async () => {
    const { kept } = await planned();
    await tap(/^Add another/);
    await press(row(/^Bode's Galaxy/));
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.asked.map((i) => i.target)).toEqual(["M42", "M81"]));
    expect(headline()).toMatch(/^2 targets, until \d/);
    expect(screen.getAllByRole("button", { name: /^(Orion Nebula|Bode's Galaxy)/ })).toHaveLength(2);
  });

  it("comes back as it was when taking it off was a slip", async () => {
    const { at, kept } = await planned();
    await tap("Remove");
    await waitFor(() => expect(kept.plan).toBeNull());
    expect(at.told.at(-1)).toBe('PUT /api/imaging/plan {"items":[]}');
    await waitFor(() => expect(row(/^Orion Nebula/)).toBeTruthy());
    await press(row(/^Orion Nebula/));
    await tap(/^Choose M42/);
    expect(row(/^Mosaic/).textContent).toContain("8 panels");
    await tap(/^Mosaic/);
    expect(gets(1)).toBe("Out");
  });

  it("is taken off and put back by two taps where targets are added", async () => {
    const { kept } = await planned();
    const [was] = kept.asked;
    await tap(/^Add another/);
    await press(row(/^Orion Nebula/));
    await waitFor(() => expect(kept.plan).toBeNull());
    await press(row(/^Orion Nebula/));
    await tap("Plan 1 target");
    await waitFor(() => expect(kept.asked).toEqual([was]));
  });

  it("keeps its panels as they were chosen when somebody else was quicker with a list", async () => {
    const { at, kept } = await chosen();
    for (let i = 0; i < 3; i += 1) await press(panel(1));
    kept.plan = planOf([{ target: "M81", keep_subs: true, duration_s: H }] as PlanRequestItem[], T);
    await tap("Plan it for tonight");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/just changed somewhere else/));
    expect(headline()).toMatch(/^M81/);
    expect(at.told).toEqual([]);
    await tap(/^Add another/);
    history.replaceState(null, "", "/#mosaic/M42");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await waitFor(() => expect(gets(1)).toBe("Out"));
    await tap("Add to the list");
    await waitFor(() => expect(kept.asked.map((i) => i.target).sort()).toEqual(["M42", "M81"]));
  });

  it("says it plainly when there are more panels than a night's list holds", async () => {
    const { at } = await planned();
    const words = "items must be a list of at most 20 targets, a mosaic's panels counted";
    at.refuse.push(["/api/imaging/plan", 400, words]);
    await press(button(/^Less time for M42/));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toMatch(/^There is room for 20 on one night's list/),
    );
  });

  it("says how many are too many for as long as they are, and tells the console once they fit", async () => {
    const mosaic = { columns: 5, rows: 2, step_arcmin: 19 };
    const full = [
      { target: "M42", keep_subs: true, duration_s: 1200, mosaic: { columns: 3, rows: 3, step_arcmin: 19 } },
      { target: "M31", keep_subs: true, duration_s: 600, mosaic },
      { target: "M81", keep_subs: true, duration_s: H },
    ] as PlanRequestItem[];
    const { at, kept } = await begin(evening(), planOf(full, T));
    await toList("M42 mosaic, M31 mosaic and 1 more");
    await tap(/^Add another/);
    await press(row(/^Pleiades/));
    await tap("Plan 4 targets");
    expect(line()).toBe("There is room for 20 on one night's list, and every panel is one. Take 1 off.");
    expect(screen.queryByRole("button", { name: /^Start (the night|anyway)/ })).toBeNull();
    await later(100);
    expect(at.told).toEqual([]);
    await press(row(/^Andromeda Galaxy/));
    await tap("Remove");
    await waitFor(() => expect(kept.asked.map((i) => i.target).sort()).toEqual(["M42", "M45", "M81"]));
    expect(button("Start the night")).toBeTruthy();
  });

  it("is shown the same on another phone, made there or in the chat", async () => {
    const { kept } = await planned();
    const plan = structuredClone(kept.plan);
    document.body.innerHTML = "";
    localStorage.clear();
    history.replaceState(null, "", "/");
    const other = await begin(evening(), plan);
    await toList("M42 mosaic");
    expect(row(/^Orion Nebula/).textContent).toMatch(/8 panels/);
    await later(100);
    expect(other.at.told).toEqual([]);
  });
});

/** It has had all of its time, and there is a picture of it. */
const DONE = { stacked_s: 1200, stacked_subs: 40, runs: 1, done: true, saved_runs: ["2026-12-22T20-40-00"] };
/** The first of its panels had all of its time under cloud: the console has done with it, and there is no picture. */
function clouded(plan: Body): Body {
  const first = (plan["items"] as Body[]).find((i) => (i["panel"] as Body)["number"] === 9)!;
  Object.assign(first, { ...DONE, stacked_subs: 0, saved_runs: undefined, failures: 1 });
  return plan;
}
/** Nine panels at twenty minutes and M81 after them, with this many of the nine done and the next one on. */
function under(done: number, at = T): Body {
  const plan = planOf(
    [
      { target: "M42", keep_subs: true, duration_s: 1200, mosaic: { columns: 3, rows: 3, step_arcmin: 19 } },
      { target: "M81", keep_subs: true, duration_s: H },
    ] as PlanRequestItem[],
    at - done * 1440 - 600,
  );
  const items = plan["items"] as Body[];
  const expected = plan["expected"] as { item: number }[];
  for (const { item } of expected.slice(0, done)) Object.assign(items[item]!, DONE);
  const now = expected[done]!.item;
  Object.assign(items[now]!, { stacked_s: 360, stacked_subs: 12, runs: 1 });
  return {
    ...plan,
    state: "running",
    expected: expected.slice(done),
    current: { item: now, target: items[now]!["name"], run: "r" },
  };
}
const onIt = (plan: Body, at = T) =>
  night("runStacking", (n) => {
    tonight(n, at);
    const item = (plan["items"] as Body[])[(plan["current"] as { item: number }).item]!;
    const target = { ...(n.session["target"] as Body), id: item["name"], messier: null, common_names: [] };
    n.session["target"] = target;
    (n.imaging["settings"] as Body)["exposure_ms"] = 30_000;
    Object.assign(n.imaging["run"] as Body, {
      by: "plan",
      target: { id: item["name"], name: item["name"] },
      settings: { duration_s: 1200, subs: null, keep_subs: true },
      started_at: at - 600,
      stacking_since: at - 360,
      limit_at: at + 840,
    });
  });

describe("following a mosaic", () => {
  const map = () => document.querySelectorAll(".little rect:not(.line)").length;

  it("says which panel it is at, in people's words, and shows all of them small", async () => {
    const plan = under(4);
    await begin(onIt(plan), plan);
    await waitFor(() => expect(headline()).toMatch(/^M42, panel 5 of 9, \d+ min left$/));
    expect(document.body.textContent).not.toMatch(/19' [EWNS]/);
    // Four are filled in, and the one that is on.
    expect(map()).toBe(5);
    expect(document.querySelectorAll('.little [data-state="now"]')).toHaveLength(1);
    const rows = screen.getAllByRole("listitem").filter((li) => li.closest(".gear") != null);
    expect(rows.map((li) => li.textContent)).toEqual([
      expect.stringMatching(/^M42 mosaic Orion NebulaUntil \d/),
      expect.stringMatching(/^M81 Bode's Galaxy\d/),
    ]);
    // And where all of it leaves the telescope, beside what changes the list.
    expect(button("Change").parentElement!.textContent).toMatch(/At the end/);
  });

  it("says until when it can go on where the horizon comes before its time is up", async () => {
    const plan = under(4);
    const [first] = plan["expected"] as Body[];
    Object.assign(first!, { end: T + 12 * 60, until: "set" });
    await begin(onIt(plan), plan);
    await waitFor(() => expect(headline()).toBe("M42, panel 5 of 9, 12 min left"));
    const ends = [...document.querySelectorAll(".timeline text, .marks text, text")].map((t) => t.textContent);
    expect(ends.filter((words) => /^(Until|Panel done) /.test(words ?? ""))).toEqual([
      expect.stringMatching(/^Until \d+:\d\d\s[AP]M$/),
    ]);
  });

  it("changes the picture and the panels round with a tap, and says what each has", async () => {
    const plan = under(2);
    await begin(onIt(plan), plan);
    await waitFor(() => expect(button("Show all panels")).toBeTruthy());
    await tap("Show all panels");
    const said = within(screen.getByRole("group", { name: "Panels" })).getAllByText(/./);
    expect(said.map((s) => s.textContent)).toEqual(["6 min", "20 min", "20 min"]);
    expect(screen.queryByRole("button", { name: /^Panel \d/ })).toBeNull();
    // The night goes on under it with the same words and the same button.
    expect(button("End the night")).toBeTruthy();
    await tap("Show the picture");
    expect(button("Show all panels")).toBeTruthy();
  });

  it("brings the picture up close with a tap, while that fills the window", async () => {
    const plan = under(2);
    await begin(onIt(plan), plan);
    await waitFor(() => expect(button("Show all panels")).toBeTruthy());
    await tap("Show all panels");
    expect(screen.queryByRole("button", { name: "Look closer" })).toBeNull();
    await tap("Show the picture");
    await tap("Look closer");
    expect(screen.getByRole("dialog").textContent).toMatch(/^M42, panel 3 of 9\. \d+ photos/);
  });

  it("shows the panels of one that is not on with a tap on its row, until the next photograph", async () => {
    const plan = under(4);
    const first = onIt(plan);
    // M81 goes first tonight, and the mosaic waits with four panels from another night.
    const at81 = (plan["items"] as Body[]).findIndex((i) => i["target"] === "M81");
    const run = { id: "r81", target: { id: "NGC 3031", name: "M81", ra_deg: 148.9, dec_deg: 69.07 } };
    Object.assign(plan, { current: { item: at81, target: "M81", run: "r81", stacking_since: T - 600 } });
    Object.assign(first.imaging["run"] as Body, run);
    first.session["target"] = { ...(first.session["target"] as Body), ...run.target, messier: "M81", common_names: [] };
    const { at } = await begin(first, plan);
    await waitFor(() => expect(headline()).toMatch(/^M81, /));
    // Its panels are none of what is on, so they are not in the corner of its picture.
    expect(screen.queryByRole("button", { name: "Show all panels" })).toBeNull();
    const panels = () => screen.queryByRole("group", { name: "Panels" });
    await press(row(/^M42 mosaic/));
    expect(panels()).not.toBeNull();
    expect(headline()).toMatch(/^M81, /);
    await press(row(/^M42 mosaic/));
    // They fade.
    await waitFor(() => expect(panels()).toBeNull());
    // Left open it makes way for the next photograph by itself.
    await press(row(/^M42 mosaic/));
    expect(button("Show the picture")).toBeTruthy();
    await passes(at, 30, (n) => {
      Object.assign(n.imaging["run"] as Body, { id: "r82", started_at: T + 20 });
      Object.assign(plan["current"] as Body, { run: "r82" });
    });
    await waitFor(() => expect(panels()).toBeNull());
  });

  it("shows the panels by themselves until there is a picture of the one that is on", async () => {
    const plan = under(2);
    const first = onIt(plan);
    first.imaging["stack"] = null;
    first.imaging["frame"] = null;
    await begin(first, plan);
    await waitFor(() => expect(screen.getByRole("group", { name: "Panels" })).toBeTruthy());
    expect(headline()).toMatch(/^M42, panel 3 of 9/);
    expect(screen.queryByRole("button", { name: /^Show/ })).toBeNull();
  });

  it("says of a panel that had cloud what its photos add up to, not the time that went by", async () => {
    const plan = under(2);
    const { item } = plan["current"] as { item: number };
    const items = plan["items"] as Body[];
    Object.assign(items[item]!, { stacked_s: 600, stacked_subs: 0 });
    // Ten of forty.
    Object.assign(
      items.find((i) => (i["panel"] as Body)["number"] === 9)!,
      { stacked_subs: 10 },
    );
    await begin(onIt(plan), plan);
    await tap("Show all panels");
    const said = within(screen.getByRole("group", { name: "Panels" })).getAllByText(/./);
    expect(said.map((s) => s.textContent)).toEqual(["20 min", "5 min"]);
  });

  it("asks the console where it is when the page has never heard of its target", async () => {
    const mosaic = { columns: 2, rows: 2, step_arcmin: 19 };
    const asked = [{ target: "IC 1396A", keep_subs: true, duration_s: 1200, mosaic }] as PlanRequestItem[];
    const plan = planOf(asked, T - 600);
    const [{ item }] = plan["expected"] as [{ item: number }];
    const run = { ...plan, state: "running", current: { item, target: "x", run: "r" } };
    const trunk = { id: "IC 1396A", messier: null, common_names: ["Elephant's Trunk"], family: "nebula" };
    const found = [{ ...trunk, ra_deg: 324.75, dec_deg: 57.5, major_arcmin: 20, minor_arcmin: 10 }];
    await begin(onIt(run), run, { "/api/targets": () => found });
    await waitFor(() => expect(headline()).toMatch(/^IC 1396A, panel 4 of 4/));
    await waitFor(() => expect(button("Show all panels")).toBeTruthy());
  });

  it("is not offered as the next target between two of its panels", async () => {
    const plan = { ...under(2), current: null };
    const first = onIt(under(2));
    Object.assign(first.imaging["run"] as Body, {
      state: "ended",
      ended: { reason: "duration_limit", at: T - 5, message: "", saved: true, track_on: true },
    });
    history.replaceState(null, "", "/#choose");
    await begin(first, plan);
    await waitFor(() => expect(button(/^Choose /)).toBeTruthy());
    expect(row(/^Orion Nebula/)).toBeTruthy();
    expect(button(/^Choose /).textContent).not.toBe("Choose M42");
  });

  it("is named the same from the other steps, and when the night is to be ended", async () => {
    const plan = under(4);
    await begin(onIt(plan), plan);
    await waitFor(() => expect(headline()).toMatch(/^M42, panel 5/));
    await tap("Choose");
    expect(row(/^M42, panel 5 of 9, \d+ min left$/)).toBeTruthy();
    await press(row(/^M42, panel 5 of 9/));
    await tap("End the night");
    expect(
      screen.getByText(/^This panel's \d+ photos will be saved\. The rest of the list waits for another night\.$/),
    ).toBeTruthy();
  });

  it("waits for another night when it is ended, unless there is a picture of every panel", async () => {
    const asked = async (plan: Body) => {
      // The last panel has had its time, and is about to be saved.
      const { item } = plan["current"] as { item: number };
      Object.assign((plan["items"] as Body[])[item]!, { stacked_s: 1200, stacked_subs: 40, done: true });
      document.body.innerHTML = "";
      await begin(onIt(plan), plan);
      await tap("End the night");
      return screen.getByText(/ will be saved\. /).textContent;
    };
    expect(await asked(under(8))).toMatch(/The rest of the list won't be photographed\.$/);
    cleanup();
    expect(await asked(clouded(under(8)))).toMatch(/The rest of the list waits for another night\.$/);
  });

  it("goes by the name of its target once the list it was on is gone", async () => {
    const first = onIt(under(2));
    Object.assign(first.imaging["run"] as Body, {
      state: "ended",
      ended: { reason: "duration_limit", at: T - 60, message: "", saved: true, track_on: true },
    });
    history.replaceState(null, "", "/#choose");
    await begin(first, null);
    await waitFor(() => expect(row(/^M42 is done$/)).toBeTruthy());
    expect(button(/^Choose /).textContent).not.toBe("Choose M42");
    await press(row(/^M42 is done$/));
    expect(headline()).toBe("M42 is done");
    expect(document.body.textContent).not.toMatch(/M42 [\d.]+'/);
  });

  it("is not there for a target that is no mosaic", async () => {
    const plan = under(9);
    await begin(onIt(plan), plan);
    await waitFor(() => expect(headline()).toMatch(/^M81, \d+ min left$/));
    expect(screen.queryByRole("button", { name: "Show all panels" })).toBeNull();
  });
});

describe("a list that somebody else can change as well", () => {
  afterEach(() => vi.useRealTimers());
  const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

  it("is read again on the way from a mosaic's panels to the list", async () => {
    const mosaic = { columns: 3, rows: 3, step_arcmin: 19 };
    const asked = [{ target: "M42", keep_subs: true, duration_s: 1200, mosaic }] as PlanRequestItem[];
    history.replaceState(null, "", "/#mosaic/M42");
    const { kept } = await begin(evening(), planOf(asked, T));
    await waitFor(() => expect(button("Tonight's list")).toBeTruthy());
    await later(300);
    // In the chat meanwhile. Left to itself the page asks every fifteen seconds.
    kept.plan = planOf([...asked, { target: "M81", keep_subs: true, duration_s: H }] as PlanRequestItem[], T);
    await tap("Tonight's list");
    await waitFor(() => expect(headline()).toMatch(/^2 targets, until \d/), { timeout: 1500 });
  });

  it("is asked for at once when the next of its photographs has begun", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(T * 1000);
    const { at, kept } = await begin(onIt(under(2)), under(2));
    await pass(3000);
    expect(headline()).toMatch(/^M42, panel 3 of 9/);
    const heard: string[] = [];
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
      heard.push(String(input));
      return real(input, init);
    });
    [kept.plan, at.now] = [under(3), onIt(under(3))];
    (at.now.imaging["run"] as Body)["id"] = "next";
    // Whatever is asked for every so often, the list comes right after the answer that tells of the next one.
    while (heard.filter((path) => path === "/api/imaging").length < 1) await pass(50);
    await pass(50);
    expect(heard.slice(heard.indexOf("/api/imaging"))).toContain("/api/imaging/plan");
    expect(headline()).toMatch(/^M42, panel 8 of 9/);
  });

  it("is followed closely between two of its photographs, for the next one is about to begin", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(T * 1000);
    const plan = { ...under(2), current: null };
    const between = onIt(under(2));
    Object.assign(between.imaging["run"] as Body, {
      state: "ended",
      ended: { reason: "done", at: T - 2, message: "" },
    });
    (between.imaging["stack"] as Body)["state"] = "ended";
    await begin(between, plan);
    await pass(2000);
    expect(headline()).toBe("Going on to the next panel");
    const ask = vi.fn(fetch);
    vi.stubGlobal("fetch", ask);
    await pass(5000);
    const heard = ask.mock.calls.filter(([path]) => path === "/api/imaging").length;
    expect(heard).toBeGreaterThanOrEqual(4);
  });

  it("can be told what to do again after a look that was never answered", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(T * 1000);
    history.replaceState(null, "", "/#night");
    const { at, kept } = await begin(evening(), planOf([{ target: "M81", keep_subs: true, duration_s: 3 * H }], T));
    await pass(1500);
    const real = globalThis.fetch;
    let deaf = true;
    // The browser itself waits for minutes. Whatever else is asked is answered, and an order takes the console a while.
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      if (deaf && String(input) === "/api/imaging/plan" && init?.method == null) return new Promise<Response>(() => {});
      if (init?.method != null) await new Promise((done) => setTimeout(done, 1500));
      return real(input, init);
    });
    await poke(button("Less time for M81"));
    await pass(21_000);
    expect(at.told).toEqual([]);
    deaf = false;
    await pass(5000);
    await poke(button("Less time for M81"));
    // Two orders, one after the other. The one that was given up stays unanswered all the while, and is no matter.
    await poke(button("Start the night"));
    await pass(6000);
    expect(kept.asked).toMatchObject([{ target: "M81" }]);
    expect(starts(at.told)).toEqual(["POST /api/imaging/plan/start"]);
  });
});

describe("a mosaic that takes more than a night", () => {
  /** The next evening, with five of the nine done and nothing of M81. */
  const NEXT = T + 24 * H;
  const left = (more: Body = {}): Body => {
    const plan = under(5);
    for (const item of plan["items"] as Body[])
      if (item["done"] !== true) Object.assign(item, { stacked_s: 0, stacked_subs: 0 });
    return {
      ...plan,
      state: "ended",
      current: null,
      expected: [],
      ended: { reason: "night_end", at: T + 8 * H, message: "", rested: true },
      ...more,
    };
  };

  /** The page as the night has just ended by itself, with this many panels done. */
  const over = (reason: string, done: number, more = (plan: Body) => plan) => {
    const plan = left({ ended: { reason, at: T - 60, message: "", rested: true } });
    for (const item of (plan["items"] as Body[]).slice(0, done)) Object.assign(item, DONE);
    return begin(
      night("runEnded", (n) => {
        tonight(n);
        Object.assign(n.imaging["run"] as Body, { by: "plan", started_at: T - 3000 });
        n.session["target"] = null;
        n.session["track"] = { wanted: false, state: "off" };
      }),
      more(plan),
    );
  };

  /** The same evening, with fourteen of its twenty minutes in a picture of the next panel. */
  const half = (plan = left()): Body => {
    const two = (plan["items"] as Body[]).find((i) => (i["panel"] as Body | undefined)?.["number"] === 2)!;
    Object.assign(two, { stacked_s: 840, stacked_subs: 28, runs: 1, saved_runs: ["2026-12-22T22-40-00"] });
    return plan;
  };
  it("goes on with a panel that has some of its time, and says how much more it gets", async () => {
    const { at } = await begin(evening(undefined, NEXT), half());
    await toList("M42 mosaic, M81");
    await tap("Change the panels");
    expect([gets(9), gets(2), gets(7)]).toEqual(["Done", "+6 min", "20 min"]);
    expect(line()).toContain(`The 4 left are done by ${clock(NEXT + 4 * 240 + 3 * 1200 + 360)}.`);
    await tap("Tonight's list");
    await tap("Start the night");
    await waitFor(() => expect(starts(at.told)).toEqual(['POST /api/imaging/plan/start {"carry_on":true}']));
  });

  it("says the same of that panel on both of its pages the night it was ended in", async () => {
    const plan = half(under(5));
    const { item } = plan["current"] as { item: number };
    Object.assign((plan["items"] as Body[])[item]!, { stacked_s: 840, saved_runs: ["2026-12-23T01-20-00"] });
    const ended = { reason: "stopped", at: T - 60, message: "", rested: true };
    const night = { sunset: T - H, start: T - H, end: T + 9 * H, sunrise: T + 10 * H };
    history.replaceState(null, "", "/#mosaic/M42");
    await begin(evening(), { ...plan, state: "ended", current: null, ended, night });
    // The console says itself how the night would go on from here.
    await waitFor(() => expect(gets(2)).toBe("+6 min"));
    await tap("Tonight's list");
    await waitFor(() => expect(gets(2)).toBe("+6 min"));
  });

  it("asks for no more of that panel than it lacks once the list is another", async () => {
    const { kept } = await begin(evening(undefined, NEXT), half());
    await toList("M42 mosaic, M81");
    await tap(/^Add another/);
    await press(row(/^Pleiades/));
    await tap("Plan 3 targets");
    await waitFor(() => expect(kept.asked).toHaveLength(3));
    // To the console that is a new list, in which every panel begins from nothing.
    const m42 = () => kept.asked.find((i) => i.target === "M42");
    expect(m42()).toMatchObject({ duration_s: 1200, mosaic: { half: [2], leave_out: [3, 5, 6, 8, 9] } });
    await press(row(/^Orion Nebula/));
    await tap("Change the panels");
    expect(gets(2)).toBe("+10 min");
    // Half of the time or a quarter of it comes to the same for a panel that has as much already.
    const seen = [];
    for (let i = 0; i < 3; i += 1) {
      await press(panel(2));
      seen.push(gets(2));
    }
    expect(seen).toEqual(["+5 min", "Out", "+10 min"]);
    // Longer each, it lacks more than half.
    await tap("More time for each");
    await tap("More time for each");
    await tap("Tonight's list");
    await waitFor(() => expect(m42()).toMatchObject({ duration_s: 1800 }));
    expect((m42() as { mosaic: PlanMosaicRequest }).mosaic.half).toBeUndefined();
  });

  it("isn't thrown away with one tap either when no panel is finished yet", async () => {
    const plan = half(left());
    for (const item of plan["items"] as Body[])
      if (item["done"] === true)
        Object.assign(item, { stacked_s: 0, stacked_subs: 0, runs: 0, done: false, saved_runs: undefined });
    const { at } = await begin(evening(undefined, NEXT), plan);
    await toList("M42 mosaic, M81");
    const lost = "The M42 mosaic has 14 min so far. It would have to start over.";
    await tap("Clear the list");
    expect(screen.getByText(`Both targets come off it. ${lost}`)).toBeTruthy();
    await tap("Keep it");
    await press(row(/^Orion Nebula/));
    await tap("Remove");
    expect(screen.getByText(lost)).toBeTruthy();
    await tap("Keep it");
    await later(100);
    expect(at.told).toEqual([]);
    // Its panels are places in the sky by now, and those of another size are others.
    await tap("Change the panels");
    expect(button("One column more").hasAttribute("disabled")).toBe(true);
  });

  it("begins from nothing once it is taken off all the same", async () => {
    const { kept } = await begin(evening(undefined, NEXT), half());
    await toList("M42 mosaic, M81");
    await press(row(/^Orion Nebula/));
    await tap("Remove");
    await tap("Take it off");
    await waitFor(() => expect(kept.asked.map((i) => i.target)).toEqual(["M81"]));
    history.replaceState(null, "", "/#mosaic/M42");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await waitFor(() => expect(button("One column more").hasAttribute("disabled")).toBe(false));
    expect(gets(9)).toBe(gets(7));
    expect(gets(2)).toBe(gets(7));
  });

  it("says at the end how many are left", async () => {
    await over("night_end", 0);
    await waitFor(() => expect(headline()).toBe("The night is done"));
    expect(line()).toBe(
      "It went on until dawn. 4 panels are left for another night. It has put itself away and the cooler is off.",
    );
    expect(screen.getByText("5 of 9 panels")).toBeTruthy();
  });

  it("makes room for what it says of photos that a power cut left behind", async () => {
    const cut = (plan: Body) => {
      Object.assign((plan["items"] as Body[])[8]!, { cut_runs: ["2026-12-22T20-10-00Z-M42"] });
      return plan;
    };
    const sheet = () => document.querySelector<HTMLElement>(".app")!.dataset["sheet"];
    await over("done", 9);
    await waitFor(() => expect(headline()).toBe("The night is done"));
    expect(sheet()).toBe("pair");
    cleanup();
    await over("done", 9, cut);
    await waitFor(() => expect(line()).toContain("Some photos of one panel are on the disk, not stacked."));
    // One size up from there. A size without a name is the ordinary one.
    expect(sheet()).toBeUndefined();
  });

  it("says when all of them are done that they are for a computer to put together", async () => {
    await over("done", 9);
    await waitFor(() => expect(headline()).toBe("The night is done"));
    expect(line()).toBe(
      "All 9 panels are done. Join them on a computer. It has put itself away and the cooler is off.",
    );
  });

  it("isn't done while there is no picture of one of them, and that one can be taken the same night", async () => {
    const dusk = T - H;
    const night = { sunset: dusk, start: dusk, end: T + 9 * H, sunrise: T + 10 * H };
    const { at } = await over("pushed_away", 10, (plan) => ({ ...clouded(plan), night }));
    await waitFor(() => expect(headline()).toBe("The telescope was pushed"));
    expect(line()).toMatch(/^That ended the night\. 1 panel is left\./);
    await tap("Carry on with the night");
    // The console would pass it over, so it goes on a list of its own.
    await waitFor(() => expect(headline()).toMatch(/^M42 mosaic, until \d/));
    expect(row(/^Orion Nebula/).textContent).toMatch(/1 panel left/);
    expect(at.told).toEqual([]);
  });

  it("is on the next night's list by itself, and goes on from what it has", async () => {
    const { at } = await begin(evening(undefined, NEXT), left({ rest_at_end: false }));
    await toList("M42 mosaic, M81");
    expect(row(/^Orion Nebula/).textContent).toMatch(/4 panels left/);
    // Looked at, it is still the console's own list, which knows how far everything had got.
    await later(100);
    expect(at.told).toEqual([]);
    await tap("Start the night");
    await waitFor(() => expect(starts(at.told)).toEqual(['POST /api/imaging/plan/start {"carry_on":true}']));
    // It means to put the telescope away then, and had been told not to.
    await waitFor(() => expect(at.told.at(-1)).toBe('PUT /api/imaging/plan/rest_at_end {"rest_at_end":false}'));
    expect(at.told.some((t) => t.startsWith("PUT /api/imaging/plan {"))).toBe(false);
  });

  it("speaks of the last one when that is all there is left of it", async () => {
    const plan = left();
    for (const item of (plan["items"] as Body[]).slice(1, 9)) Object.assign(item, DONE);
    history.replaceState(null, "", "/#mosaic/M42");
    await begin(evening(undefined, NEXT), plan);
    await waitFor(() => expect(line()).toMatch(/^The last one is done by \d+:\d\d\s[AP]M\.$/));
    expect(document.querySelectorAll(".panels [data-as=done]").length).toBe(8);
  });

  it("takes a panel again whose time went by without a picture of it", async () => {
    const { at, kept } = await begin(evening(undefined, NEXT), clouded(left()));
    await toList("M42 mosaic, M81");
    expect(row(/^Orion Nebula/).textContent).toMatch(/5 panels left/);
    await later(100);
    expect(at.told).toEqual([]);
    await tap("Start the night");
    // Gone on with, the console would pass it over. It is given the list without those that are done.
    await waitFor(() => expect(starts(at.told)).toEqual(["POST /api/imaging/plan/start"]));
    expect(kept.asked[0]).toMatchObject({ target: "M42", mosaic: { leave_out: [3, 5, 6, 8] } });
    expect(kept.asked[1]).toMatchObject({ target: "M81" });
  });

  it("is done at the same time on both of its pages, with what the panel has that it was ended in", async () => {
    const ended = { reason: "stopped", at: T - 60, message: "", rested: true };
    const night = { sunset: T - H, start: T - H, end: T + 9 * H, sunrise: T + 10 * H };
    history.replaceState(null, "", "/#night");
    await begin(evening(), { ...under(5), state: "ended", current: null, ended, night });
    await waitFor(() => expect(row(/^Orion Nebula/)).toBeTruthy());
    const [, until] = /to (\d+:\d\d\s[AP]M), 4 panels left/.exec(row(/^Orion Nebula/).textContent!)!;
    await tap("Change the panels");
    expect(line()).toContain(`The 4 left are done by ${until}.`);
  });

  it("stays the size it is, and a panel that is done is so again after a slip", async () => {
    history.replaceState(null, "", "/#mosaic/M42");
    await begin(evening(undefined, NEXT), left());
    await waitFor(() => expect(gets(9)).toBe("Done"));
    for (const other of ["One column less", "One column more", "One row less", "One row more"])
      expect(button(other).hasAttribute("disabled")).toBe(true);
    await press(panel(9));
    expect(gets(9)).toBe("20 min");
    for (let i = 0; i < 3; i += 1) await press(panel(9));
    expect(gets(9)).toBe("Done");
    expect(line()).toMatch(/^The 4 left are done by /);
  });

  it("is not lost with one tap: what is done would have to be done again", async () => {
    const { at, kept } = await begin(evening(undefined, NEXT), left());
    await toList("M42 mosaic, M81");
    const lost = "5 of the M42 mosaic's 9 panels are done. It would have to start over.";
    await tap("Clear the list");
    expect(screen.getByText(`Both targets come off it. ${lost}`)).toBeTruthy();
    await tap("Keep it");
    await press(row(/^Orion Nebula/));
    await tap("Remove");
    expect(screen.getByText(lost)).toBeTruthy();
    await tap("Keep it");
    await later(100);
    expect(at.told).toEqual([]);
    expect(row(/^Orion Nebula/).textContent).toMatch(/4 panels left/);
    await tap("Remove");
    await tap("Take it off");
    await waitFor(() => expect(kept.asked.map((i) => i.target)).toEqual(["M81"]));
    // It starts over then.
    await tap(/^Add another/);
    await waitFor(() => expect(row(/^Orion Nebula/)).toBeTruthy());
  });

  it("doesn't make way for a list that was on this phone before, and never told", async () => {
    const { at, kept } = await begin(evening());
    await waitFor(() => expect(row(/^Orion Nebula/)).toBeTruthy());
    await tap("Pick several");
    await press(row(/^Pleiades/));
    await tap("Choose");
    // The laptop's night went on until dawn.
    kept.plan = clouded(left());
    at.now = evening(undefined, NEXT);
    document.dispatchEvent(new Event("visibilitychange"));
    await toList("M42 mosaic, M81");
    await later(100);
    expect(at.told).toEqual([]);
  });

  it("isn't stopped by a second phone that wants to go on with it as well", async () => {
    const { at, kept } = await begin(evening(undefined, NEXT), left());
    await toList("M42 mosaic, M81");
    // Begun on the laptop a moment ago, the telescope is on its way. This phone has only heard of that.
    at.now = evening((n) => {
      n.session["goto"] = {
        state: "slewing",
        target_id: "x",
        destination: { alt_deg: 40, az_deg: 120 },
        correction: 0,
      };
      n.session["mount"] = { ...(n.session["mount"] as Body), moving: true };
    }, NEXT);
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => expect(stop()).not.toBeNull());
    kept.plan = left({ state: "running", ended: null, expected: under(5)["expected"] });
    await tap("Start the night");
    await waitFor(() => expect(headline()).toMatch(/^Going on to /));
    expect(at.told).toEqual([]);
  });

  it("says beforehand when the disk is too small for what is left", async () => {
    const plan = left({ disk: { need_bytes: 0, free_bytes: 5e9 } });
    const { at, kept } = await begin(evening(undefined, NEXT), plan);
    await toList("M42 mosaic, M81");
    expect(line()).toMatch(/^Every photo would take \d+\sGB and the disk has 5\sGB left\.$/);
    expect(button("Start anyway")).toBeTruthy();
    expect(at.told).toEqual([]);
    await tap("Keep only the stacked pictures");
    await waitFor(() => expect(kept.asked.map((i) => i.keep_subs)).toEqual([false, false]));
    expect(kept.asked[0]).toMatchObject({ mosaic: { leave_out: [3, 5, 6, 8, 9] } });
  });

  it("leaves the telescope where it is told to, as on any other night", async () => {
    const { at } = await begin(evening(undefined, NEXT), left());
    await toList("M42 mosaic, M81");
    const end = within(screen.getByRole("group", { name: "At the end" }));
    const picked = (name: string) => end.getByRole("button", { name }).getAttribute("aria-pressed");
    expect(picked("Put it away")).toBe("true");
    await tap("Leave it");
    expect(picked("Leave it")).toBe("true");
    expect(line()).toMatch(/cap the tube before sunrise/);
    // The console takes no word on that before the list goes on.
    expect(at.told).toEqual([]);
    await tap("Start the night");
    await waitFor(() => expect(at.told.at(-1)).toBe('PUT /api/imaging/plan/rest_at_end {"rest_at_end":false}'));
  });

  it("still leaves it there after the phone has dropped the page, but not after another night", async () => {
    const end = (name: string) => button(name).getAttribute("aria-pressed");
    history.replaceState(null, "", "/#night");
    await begin(evening(undefined, NEXT), left());
    await waitFor(() => expect(end("Put it away")).toBe("true"));
    await tap("Leave it");
    cleanup();
    const { at } = await begin(evening(undefined, NEXT + 60), left());
    await waitFor(() => expect(end("Leave it")).toBe("true"));
    await tap("Start the night");
    await waitFor(() => expect(at.told.at(-1)).toBe('PUT /api/imaging/plan/rest_at_end {"rest_at_end":false}'));
    cleanup();
    // What was said of that night says nothing of the next.
    history.replaceState(null, "", "/#night");
    const ended = { reason: "night_end", at: NEXT + 8 * H, message: "", rested: true };
    await begin(evening(undefined, NEXT + 24 * H), left({ ended }));
    await waitFor(() => expect(end("Put it away")).toBe("true"));
  });

  it("puts it away after a new list, whatever was said of one that is all done", async () => {
    const plan = left({ rest_at_end: false });
    for (const item of plan["items"] as Body[]) Object.assign(item, DONE);
    const { at } = await begin(evening(undefined, NEXT), plan);
    await waitFor(() => expect(row(/^Pleiades/)).toBeTruthy());
    await press(row(/^Pleiades/));
    await tap(/^Choose M45/);
    await tap("Add another");
    await press(row(/^Bode's Galaxy/));
    // The console takes a moment over a list, and says the same as soon as it has it.
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "PUT") await new Promise((done) => setTimeout(done, 500));
      return real(input, init);
    });
    await tap("Plan 2 targets");
    const said = () => button("Put it away").getAttribute("aria-pressed");
    expect(said()).toBe("true");
    await waitFor(() => expect(at.told.at(-1)).toMatch(/^PUT/));
    expect(said()).toBe("true");
  });

  it("still leaves it there when something about the list is changed after that", async () => {
    const { at, kept } = await begin(evening(undefined, NEXT), left());
    await toList("M42 mosaic, M81");
    await tap("Leave it");
    await press(row(/^Bode's Galaxy/));
    await tap("Remove");
    // To the console it is a new list, and after one of those the telescope puts itself away.
    await waitFor(() => expect(kept.plan).toMatchObject({ state: "ready", rest_at_end: false }));
    expect(screen.getByRole("button", { name: "Leave it" }).getAttribute("aria-pressed")).toBe("true");
    await tap("Start the night");
    await waitFor(() => expect(starts(at.told)).toEqual(["POST /api/imaging/plan/start"]));
    expect(kept.plan).toMatchObject({ state: "running", rest_at_end: false });
  });

  it("is begun anew without what is done when something about the list is changed", async () => {
    const { at, kept } = await begin(evening(undefined, NEXT), left());
    await toList("M42 mosaic, M81");
    await press(row(/^Bode's Galaxy/));
    await tap("Remove");
    await waitFor(() => expect(kept.asked).toHaveLength(1));
    // The east column's three and the north of the middle one are what is left.
    expect(kept.asked[0]).toMatchObject({ target: "M42", mosaic: { leave_out: [3, 5, 6, 8, 9] } });
    await tap("Start the night");
    await waitFor(() => expect(starts(at.told)).toEqual(["POST /api/imaging/plan/start"]));
    // What the console now calls left out, this phone still knows to be done.
    const plan = kept.plan!;
    const [first] = plan["expected"] as { item: number }[];
    kept.plan = { ...plan, current: { item: first!.item, target: "x", run: "r" } };
    at.now = onIt(kept.plan, NEXT);
    // Looked at again, the page asks at once.
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => expect(headline()).toMatch(/^M42, panel 2 of 9/));
  });
});

/** What is drawn on each canvas, call by call. */
function sketched() {
  const drawn: { on: HTMLCanvasElement; calls: [string, unknown[]][] }[] = [];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    const calls: [string, unknown[]][] = [];
    drawn.push({ on: this, calls });
    const does =
      (name: string) =>
      (...args: unknown[]) => {
        calls.push([name, args]);
        return { addColorStop: () => undefined, width: 0 };
      };
    return new Proxy({}, { get: (_, name) => does(String(name)), set: () => true }) as never;
  } as never);
  return drawn;
}

describe("how the console says a mosaic would lie", () => {
  const NEXT = T + 24 * H;
  afterEach(() => void vi.restoreAllMocks());

  /** The page of a target's mosaic, once its panels are there. */
  async function mosaicPage(id: string, angle?: number, step?: number[], turn?: number) {
    history.replaceState(null, "", `/#mosaic/${id}`);
    const route = () => laid(question(), angle, step, turn);
    const made = await begin(evening(), null, { "/api/imaging/plan/mosaic": route });
    await waitFor(() => expect(screen.getByRole("group", { name: "Panels" })).toBeTruthy());
    return made;
  }
  const squares = () => screen.getAllByRole("button", { name: /^Panel \d/ });
  const north = () => screen.queryByRole("img", { name: "North" });

  it("draws the panels upright in the cell's shape, over stars turned by the grid's angle", async () => {
    const drawn = sketched();
    await mosaicPage("M42", 47.3, [40.1, 23.3], 4.7);
    await tap("One row less");
    await tap("One row less");
    await waitFor(() => expect(screen.getByText("Mosaic of 2 panels, at least 80′ × 23′ clean")).toBeTruthy());
    const panels = screen.getByRole("group", { name: "Panels" });
    const [width, height] = [panels.style.width, panels.style.height].map(parseFloat) as [number, number];
    expect(panels.style.gridTemplateColumns).toBe("repeat(2, minmax(0, 1fr))");
    expect(Math.abs(width / 2 / height / (40.1 / 23.3) - 1)).toBeLessThan(0.02);
    expect(north()!.style.transform).toBe("rotate(47.3deg)");
    // The canvas is turned clockwise before the chart is drawn on it.
    const stars = drawn.filter((d) => d.on.getAttribute("aria-label") === "The stars around Orion Nebula").at(-1)!;
    const before = stars.calls.slice(
      0,
      stars.calls.findIndex(([name]) => name === "save"),
    );
    expect(before.filter(([name]) => name === "rotate").map(([, [by]]) => by)).toEqual([(47.3 * Math.PI) / 180]);
  });

  it.each([
    ["M42", 3, 3],
    ["M1", 3, 3],
    ["M33", 2, 3],
    ["M8", 2, 1],
  ])("proposes for %s what it did before, while the angle is unknown", async (id, across, down) => {
    await mosaicPage(id);
    expect(screen.getByText(`${across} across`)).toBeTruthy();
    expect(screen.getByText(`${down} down`)).toBeTruthy();
    expect(squares()).toHaveLength(across * down);
    expect(north()).toBeNull();
  });

  it.each([
    ["M42", 2, 3],
    ["M1", 3, 3],
  ])("proposes for %s by the cell along the frame's own sides", async (id, across, down) => {
    await mosaicPage(id, 45, [38.8, 18.7]);
    expect(screen.getByText(`${across} across`)).toBeTruthy();
    expect(screen.getByText(`${down} down`)).toBeTruthy();
  });

  it("shows the star chart and no button to press until the console has answered", async () => {
    let come!: () => void;
    const held = new Promise<void>((done) => (come = done));
    history.replaceState(null, "", "/#mosaic/M42");
    const route = () => {
      const asked = question();
      return held.then(() => laid(asked));
    };
    await begin(evening(), null, { "/api/imaging/plan/mosaic": route });
    await waitFor(() => expect(screen.getByRole("img", { name: "The stars around Orion Nebula" })).toBeTruthy());
    expect(headline()).toBe("Orion Nebula M42");
    expect(screen.queryByRole("group", { name: "Panels" })).toBeNull();
    expect(screen.queryByText(/Mosaic of|′/)).toBeNull();
    expect(screen.getByText("Star chart")).toBeTruthy();
    expect(button("Plan it for tonight").hasAttribute("disabled")).toBe(true);
    come();
    await waitFor(() => expect(screen.getByRole("group", { name: "Panels" })).toBeTruthy());
    expect(button("Plan it for tonight").hasAttribute("disabled")).toBe(false);
  });

  it("is told of a new mosaic with neither a step nor a grid", async () => {
    const { kept } = await chosen();
    await tap("Plan it for tonight");
    await waitFor(() => expect(kept.asked).toHaveLength(1));
    expect((kept.asked[0] as { mosaic: PlanMosaicRequest }).mosaic).toEqual({ columns: 3, rows: 3 });
  });

  const GRID = { angle_deg: 40, step_arcmin: [30, 20] };
  /** A list of another night with M42's mosaic, of which this many panels are finished, and M81 after it. */
  const another = (mosaic: Body, done: number): Body => {
    const plan = planOf(
      [
        { target: "M42", keep_subs: true, duration_s: 1200, mosaic },
        { target: "M81", keep_subs: true, duration_s: H },
      ] as unknown as PlanRequestItem[],
      T,
    );
    for (const item of (plan["items"] as Body[]).slice(0, done)) Object.assign(item, DONE);
    const ended = { reason: "night_end", at: T + 8 * H, message: "", rested: true };
    return { ...plan, state: "ended", current: null, expected: [], ended };
  };
  const m42 = (asked: PlanRequestItem[]) =>
    (asked.find((i) => i.target === "M42") as unknown as { mosaic: PlanMosaicRequest }).mosaic;

  it.each([
    ["a grid", { grid: GRID }, []],
    ["a typed step", { step_arcmin: 19 }, [1]],
  ])("asks again by %s for what the console has of another night", async (_, by, leftOut) => {
    const mosaic = { columns: 3, rows: 3, ...by };
    const { kept } = await begin(evening(undefined, NEXT), another(mosaic, 1));
    await toList("M42 mosaic, M81");
    await tap(/^Add another/);
    await press(row(/^Pleiades/));
    await tap("Plan 3 targets");
    await waitFor(() => expect(kept.asked).toHaveLength(3));
    // With a grid the console keeps count, and no panel is left out for being finished.
    expect(m42(kept.asked)).toEqual({ ...mosaic, ...(leftOut.length > 0 && { leave_out: leftOut }) });
  });

  it("asks by neither once the columns of one that has nothing yet are changed", async () => {
    history.replaceState(null, "", "/#mosaic/M42");
    const plan = planOf(
      [
        { target: "M42", keep_subs: true, duration_s: 1200, mosaic: { columns: 3, rows: 3, grid: GRID } },
      ] as unknown as PlanRequestItem[],
      T,
    );
    const { kept } = await begin(evening(), plan);
    await waitFor(() => expect(screen.getAllByRole("button", { name: /^Panel \d/ })).toHaveLength(9));
    await tap("One column less");
    await tap("Tonight's list");
    await waitFor(() => expect(kept.asked).toHaveLength(1));
    expect(m42(kept.asked)).toEqual({ columns: 2, rows: 3 });
  });

  it("asks one night more of a finished mosaic on its grid, where its list is offered again", async () => {
    const mosaic = { columns: 3, rows: 3, grid: GRID };
    const { kept } = await begin(evening(undefined, NEXT), another(mosaic, 10));
    await waitFor(() => expect(row(/^Orion Nebula/)).toBeTruthy());
    await tap("Pick several");
    await waitFor(() => expect(row(/^Last night's list/)).toBeTruthy());
    await press(row(/^Last night's list/));
    await waitFor(() => expect(kept.asked.length).toBeGreaterThan(0));
    expect(m42(kept.asked)).toEqual({ ...mosaic, nights: 2 });
  });

  it("says how it would lie tonight, not how a list that has ended was laid on another night", async () => {
    history.replaceState(null, "", "/#mosaic/M42");
    const route = () => laid(question(), 45, [38.8, 18.7]);
    await begin(evening(undefined, NEXT), another({ columns: 3, rows: 3 }, 0), { "/api/imaging/plan/mosaic": route });
    await waitFor(() => expect(screen.getByText("Mosaic of 9 panels, at least 116′ × 56′ clean")).toBeTruthy());
  });

  it("says the size for the new time once the time of one on the list is changed", async () => {
    history.replaceState(null, "", "/#mosaic/M42");
    const mosaic = { columns: 3, rows: 3 };
    const plan = planOf([{ target: "M42", keep_subs: true, duration_s: 1200, mosaic }] as PlanRequestItem[], T);
    const route = () => laid(question(), 45, [22, 14]);
    const { kept } = await begin(evening(), plan, { "/api/imaging/plan/mosaic": route });
    // As the console's own list says it, for as long as nobody has changed that.
    await waitFor(() => expect(screen.getByText("Mosaic of 9 panels, at least 57′ × 57′ clean")).toBeTruthy());
    await tap("Less time for each");
    await waitFor(() => expect(screen.getByText("Mosaic of 9 panels, at least 66′ × 42′ clean")).toBeTruthy());
    // The console has not been told of it yet.
    expect(kept.asked).toEqual([]);
  });

  it("calls a panel by its number in the grid, on the list and on its saved picture alike", async () => {
    const mosaic = { columns: 3, rows: 3, step_arcmin: 19, leave_out: [1] };
    const plan = planOf([{ target: "M42", keep_subs: true, duration_s: 1200, mosaic }] as PlanRequestItem[], T - 3000);
    const items = plan["items"] as Body[];
    const numbered = (n: number) => items.findIndex((i) => (i["panel"] as Body)["number"] === n);
    // Panel 9 was finished before it, and panel 6 is on.
    Object.assign(items[numbered(9)]!, DONE);
    Object.assign(items[numbered(6)]!, { stacked_s: 360, stacked_subs: 12, runs: 1 });
    const current = { item: numbered(6), target: items[numbered(6)]!["name"], run: "r" };
    const expected = (plan["expected"] as { item: number }[]).filter((r) => r.item !== numbered(9));
    const running = { ...plan, state: "running", current, expected };
    const { at, kept } = await begin(onIt(running), running);
    await waitFor(() => expect(headline()).toMatch(/^M42, panel 6 of 9, /));

    // Its photo is in: the list of all photographs and the photo itself call it the same.
    const name = String(items[numbered(6)]!["name"]);
    Object.assign(items[numbered(6)]!, DONE, { saved_runs: ["2026-12-23T01-00-00Z-six"] });
    const shot = {
      folder: "six",
      run: "2026-12-23T01-00-00Z-six",
      target: name,
      target_id: name,
      started_at: T - 2000,
      ended_at: T - 800,
      reason: "duration_limit",
      stacked: 40,
      exposure_s: 1200,
      keep_subs: true,
      picture: "/api/imaging/runs/six/picture.jpg",
      fits: "/api/imaging/runs/six/stack.fits",
    };
    at.answer["/api/imaging/runs"] = () => ({ runs: [shot] });
    kept.plan = { ...running, state: "ended", current: null, expected: [] };
    at.now = evening();
    document.dispatchEvent(new Event("visibilitychange"));
    await more(/^Telescope computer/, "Photographs");
    await waitFor(() => expect(document.querySelector(".over .row b")?.textContent).toBe("M42, panel 6 of 9"));
    await press(document.querySelector<HTMLElement>(".over .row")!);
    await waitFor(() =>
      expect(screen.getByRole("dialog", { name: "The photo up close" }).textContent).toMatch(/M42, panel 6 of 9/),
    );
  });

  it("says what two panels left out do to the picture", async () => {
    await chosen();
    for (const i of [1, 3]) for (let tapped = 0; tapped < 3; tapped += 1) await press(panel(i));
    expect(line()).toMatch(/^2 left out leave holes\. The other 7 are done by /);
  });
});

describe("what time and nights do to a mosaic (101 US10)", () => {
  const NEXT = T + 24 * H;
  const offer = () => screen.queryByRole("button", { name: /^The same light over two nights/ });
  const caption = (size: string) =>
    waitFor(() => expect(screen.getByText(`Mosaic of 2 panels, at least ${size} clean`)).toBeTruthy());
  const mosaicOf = (item: PlanRequestItem) => (item as unknown as { mosaic: PlanMosaicRequest }).mosaic;
  const nightLess = () => screen.queryByRole("button", { name: "One night less" });

  /** For how long the panels of the two were asked for, each time the console was asked. */
  let asked: number[] = [];
  /** A console whose clean picture goes by how long that is: the frame turns meanwhile. */
  const turning = (clean: (seconds: number) => [number, number]) => () => {
    const q = question();
    const until = q.get("until");
    const long = until == null ? 0 : Number(until) - Number(q.get("from"));
    if (long > 0) asked.push(long);
    return { ...laid(q), covers_arcmin: long > 0 ? clean(long) : [80, 30] };
  };
  /** Over half an hour a panel the picture is this, and over an hour that. */
  const halved =
    (hour: [number, number], half: [number, number] = [78, 19.6]) =>
    (long: number) =>
      long < 5400 ? half : hour;

  /** M42's mosaic of two panels on its own page, on a night with room for an hour for each. */
  async function two(clean: (seconds: number) => [number, number]) {
    asked = [];
    history.replaceState(null, "", "/#mosaic/M42");
    const route = { "/api/imaging/plan/mosaic": turning(clean) };
    const made = await begin(evening(undefined, T + 5 * H), null, route);
    await waitFor(() => expect(screen.getByRole("group", { name: "Panels" })).toBeTruthy());
    await tap("One column less");
    await tap("One row less");
    await tap("One row less");
    expect([gets(1), gets(2)]).toEqual(["1 h", "1 h"]);
    return made;
  }
  const inTwo = "30 min a night for each panel, 1 h in 2 nights. Every night at about the same hours.";

  it("asks the console again for a new time, and says the size it gives for it (US10-S2)", async () => {
    // The last of these is the time the two take once only one of them gets its hour and a quarter.
    await two((long) => (long > 7900 ? [76, 13] : long > 7200 ? [78.8, 14.9] : [79, 17]));
    await caption("79′ × 15′");
    let times = asked.length;
    await tap("Less time for each");
    expect(gets(1)).toBe("50 min");
    await caption("79′ × 17′");
    await waitFor(() => expect(asked.length).toBeGreaterThan(times));
    times = asked.length;
    await tap("More time for each");
    expect(gets(1)).toBe("1 h");
    await caption("79′ × 15′");
    await waitFor(() => expect(asked.length).toBeGreaterThan(times));
    times = asked.length;
    await tap("More time for each");
    expect(gets(1)).toBe("1 h 15 min");
    await caption("76′ × 13′");
    await waitFor(() => expect(asked.length).toBeGreaterThan(times));
  });

  it("offers two nights of half the time where the picture is a quarter larger, and takes that back (US10-S3)", async () => {
    const { kept } = await two(halved([78.8, 14.9]));
    const two_ = () => screen.getByRole("button", { name: "The same light over two nights: 78′ × 20′" });
    await waitFor(() => expect(two_()).toBeTruthy());
    await press(two_());
    expect([gets(1), gets(2)]).toEqual(["30 min", "30 min"]);
    await caption("78′ × 20′");
    expect(line()).toBe(inTwo);
    expect(offer()).toBeNull();
    await tap("All in one night");
    expect([gets(1), gets(2)]).toEqual(["1 h", "1 h"]);
    await caption("79′ × 15′");
    expect(line()).toMatch(/^Both are done by /);
    expect(screen.queryByRole("button", { name: "All in one night" })).toBeNull();
    await waitFor(() => expect(two_()).toBeTruthy());
    await press(two_());
    await tap("Plan it for tonight");
    await waitFor(() => expect(kept.asked).toHaveLength(1));
    expect(kept.asked[0]).toMatchObject({ target: "M42", duration_s: 1800 });
    expect(mosaicOf(kept.asked[0]!)).toEqual({ columns: 2, rows: 1, nights: 2 });
  });

  it("does not offer two nights for a picture that is little larger (US10-S3)", async () => {
    await two(halved([78, 17]));
    // Half an hour each has been asked about, and answered.
    await waitFor(() => expect(asked).toContain(4200));
    await caption("78′ × 17′");
    await later(100);
    expect(offer()).toBeNull();
  });

  it("does not offer two nights where a panel would get under ten minutes in each (US10-S3)", async () => {
    // Shorter than 35 minutes in all, the picture is far larger.
    await two((long) => (long <= 2100 ? [80, 40] : [80, 15]));
    for (let i = 0; i < 5; i += 1) await tap("Less time for each");
    expect(gets(1)).toBe("20 min");
    await waitFor(() => expect(offer()?.textContent).toBe("The same light over two nights: 80′ × 40′"));
    await tap("Less time for each");
    expect(gets(1)).toBe("15 min");
    await caption("80′ × 15′");
    await later(500);
    expect(offer()).toBeNull();
  });

  it("gives one night more, or one fewer, with the same time and size (US10-S4)", async () => {
    const { kept } = await two(halved([78.8, 14.9]));
    // One night has one more to be had, and none to take off.
    expect(button("One more night")).toBeTruthy();
    expect(nightLess()).toBeNull();
    expect(line()).toMatch(/^Both are done by /);
    await waitFor(() => expect(offer()).toBeTruthy());
    await press(offer()!);
    await caption("78′ × 20′");
    await later(400);
    const times = asked.length;
    await tap("One more night");
    expect(line()).toBe("30 min a night for each panel, 1 h 30 min in 3 nights. Every night at about the same hours.");
    expect([gets(1), gets(2)]).toEqual(["30 min", "30 min"]);
    await later(400);
    expect(asked.length).toBe(times);
    await caption("78′ × 20′");
    await tap("One night less");
    expect(line()).toBe(inTwo);
    await tap("One night less");
    expect(line()).toMatch(/^Both are done by /);
    expect(nightLess()).toBeNull();
    await tap("One more night");
    await tap("One more night");
    await tap("Plan it for tonight");
    await waitFor(() => expect(kept.asked).toHaveLength(1));
    expect(kept.asked[0]).toMatchObject({ target: "M42", duration_s: 1800 });
    expect(mosaicOf(kept.asked[0]!)).toEqual({ columns: 2, rows: 1, nights: 3 });
  });

  const GRID = { angle_deg: 40, step_arcmin: [30, 20] as [number, number] };
  /** M42's two panels as the console has them on its grid, after a night that began at T - 3 h. */
  const held = (nights: number, more: Body = {}, window?: [number, number]): Body => {
    const mosaic = { columns: 2, rows: 1, grid: GRID, ...(nights > 1 && { nights }) };
    const plan = planOf([{ target: "M42", keep_subs: true, duration_s: H, mosaic }] as PlanRequestItem[], T);
    if (window != null) Object.assign((plan["mosaics"] as Body[])[0]!, { window });
    const ended = { reason: "done", at: T - 60, message: "", rested: true };
    const night = { sunset: T - 3 * H, start: T - 3 * H, end: T + 9 * H, sunrise: T + 10 * H };
    return { ...plan, state: "ended", current: null, expected: [], ended, night, ...more };
  };
  /** Panel `number` has had its hour of this night. */
  const lit = (plan: Body, number: number, nights: number) => {
    const item = (plan["items"] as Body[]).find((i) => (i["panel"] as Body)["number"] === number)!;
    Object.assign(item, {
      stacked_s: H,
      stacked_subs: 120,
      runs: 1,
      saved_runs: ["2026-12-22T23-30-00Z-run"],
      nights_had: 1,
      left_s: 0,
      done: nights === 1,
    });
    return plan;
  };
  const firstNight = (more: Body = {}) => lit(lit(held(2, more), 1, 2), 2, 2);

  /** The page as such a list has just ended. */
  const ran = (plan: Body) =>
    begin(
      night("runEnded", (n) => {
        tonight(n);
        Object.assign(n.imaging["run"] as Body, { by: "plan", started_at: T - 3000 });
        // Half a minute a photo: the panels' 120 make up their hour.
        (n.imaging["settings"] as Body)["exposure_ms"] = 30_000;
        n.session["target"] = null;
        n.session["track"] = { wanted: false, state: "off" };
      }),
      plan,
    );
  const carryOn = () => screen.queryByRole("button", { name: /^Carry on/ });

  it("takes a mosaic that has had its one night on its grid for a second one (US10-S4)", async () => {
    history.replaceState(null, "", "/#mosaic/M42");
    const { kept } = await begin(evening(undefined, NEXT), lit(lit(held(1), 1, 1), 2, 1));
    await waitFor(() => expect([gets(1), gets(2)]).toEqual(["Done", "Done"]));
    await tap("One more night");
    expect([gets(1), gets(2)]).toEqual(["1 h", "1 h"]);
    await tap(/^(Plan it for tonight|Add to the list)$/);
    await waitFor(() => expect(kept.asked).toHaveLength(1));
    expect(kept.asked[0]).toMatchObject({ target: "M42", duration_s: H });
    expect(mosaicOf(kept.asked[0]!)).toEqual({ columns: 2, rows: 1, grid: GRID, nights: 2 });
  });

  it("has a night to come for a finished panel too, once the mosaic is given one more (US10-S4)", async () => {
    history.replaceState(null, "", "/#mosaic/M42");
    // Panel 1 has had its one night, panel 2 nothing yet.
    const { kept } = await begin(evening(undefined, NEXT), lit(held(1), 1, 1));
    await waitFor(() => expect([gets(1), gets(2)]).toEqual(["Done", "1 h"]));
    await tap("One more night");
    expect([gets(1), gets(2)]).toEqual(["1 h", "1 h"]);
    await tap("Tonight's list");
    await waitFor(() => expect(kept.asked).toHaveLength(1));
    expect(mosaicOf(kept.asked[0]!)).toEqual({ columns: 2, rows: 1, grid: GRID, nights: 2 });
  });

  it("counts nights after the first of two, and offers no carrying on before dawn (US10-S6)", async () => {
    await ran(firstNight());
    await waitFor(() => expect(headline()).toBe("The night is done"));
    expect(screen.getByText("1 of 2 nights")).toBeTruthy();
    // No panel is missing.
    expect(document.body.textContent).not.toMatch(/of 2 panels|panels? (is|are )?left/);
    expect(carryOn()).toBeNull();
    await press(screen.getByText("1 of 2 nights").closest("button")!);
    const map = () => within(screen.getByRole("group", { name: "Panels" })).getAllByText(/./);
    await waitFor(() => expect(map().map((p) => p.textContent)).toEqual(["1 h of 2 h", "1 h of 2 h"]));
  });

  it("says each panel's time of both nights on the mosaic's own page (US10-S6)", async () => {
    history.replaceState(null, "", "/#mosaic/M42");
    await begin(evening(), firstNight());
    await waitFor(() => expect([gets(1), gets(2)]).toEqual(["1 h of 2 h", "1 h of 2 h"]));
    expect(line()).not.toMatch(/No time|too low|left/);
    expect(carryOn()).toBeNull();
  });

  it("says the night and the panel for a mosaic that was stopped in its first night (US10-S6)", async () => {
    const ended = { reason: "stopped", at: T - 60, message: "", rested: true };
    await ran(lit(held(2, { ended }), 1, 2));
    await waitFor(() => expect(screen.getByText("Night 1, 1 of 2 panels")).toBeTruthy());
  });

  it("asks for both panels on the same grid for two nights once another target is added (US10-S6)", async () => {
    history.replaceState(null, "", "/#night");
    const { at, kept } = await begin(evening(), firstNight());
    await waitFor(() => expect(row(/^Orion Nebula/)).toBeTruthy());
    expect(carryOn()).toBeNull();
    await tap(/^Add another/);
    await press(row(/^Pleiades/));
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.asked).toHaveLength(2));
    const m42 = kept.asked.find((i) => i.target === "M42")!;
    expect(m42).toMatchObject({ duration_s: H });
    expect(mosaicOf(m42)).toEqual({ columns: 2, rows: 1, grid: GRID, nights: 2 });
    expect(at.told.filter((t) => t.includes("/start"))).toEqual([]);
  });

  /** A time of that day and the next, by the clock of wherever the test runs. */
  const local = (day: number, h: number, m: number) => new Date(2026, 11, day, h, m).getTime() / 1000;

  it("says that a waiting list starts once the frame lies along the panels (US10-S7)", async () => {
    const next = { at: local(23, 21, 10) };
    const mosaic = { columns: 2, rows: 1, grid: GRID };
    const plan = planOf([{ target: "M42", keep_subs: true, duration_s: H, mosaic }] as PlanRequestItem[], next.at);
    const message = "Waiting for the camera's frame to lie along the panels of M42.";
    await begin(evening(), { ...plan, state: "waiting", current: null, next, message });
    await waitFor(() =>
      expect(line()).toBe("It starts at 9:10\u00a0PM, once the camera's frame lies along its panels."),
    );
  });

  const window: [number, number] = [local(23, 21, 10), local(24, 1, 10)];
  const goesOn = "M42 can go on from about 9:10\u00a0PM.";
  const turned =
    "The camera's frame lies along the panels of M42 at no hour of the next night. Turn the camera back, or lay the mosaic anew.";
  const alert = {
    kind: "camera_turned",
    at: T - 60,
    message:
      "The camera's frame lies along the panels of M42 at no hour of the next night: the camera has been turned since they were laid, or their season is over. Turn it back, or lay the mosaic anew.",
  };

  it.each([
    ["panels are left", () => lit(held(1, {}, window), 1, 1)],
    ["a whole night is left", () => lit(lit(held(2, {}, window), 1, 2), 2, 2)],
  ])("says when a mosaic can go on, where %s (US10-S8)", async (_, plan) => {
    await ran(plan());
    await waitFor(() => expect(headline()).toBe("The night is done"));
    expect(line()).toContain(goesOn);
    cleanup();
    history.replaceState(null, "", "/#night");
    await begin(evening(), plan());
    await waitFor(() => expect(line()).toContain(goesOn));
    cleanup();
    await ran({ ...plan(), alerts: [alert] });
    await waitFor(() => expect(line()).toContain(turned));
    expect(line()).not.toContain("can go on from");
    cleanup();
    history.replaceState(null, "", "/#night");
    await begin(evening(), { ...plan(), alerts: [alert] });
    await waitFor(() => expect(line()).toContain(turned));
    expect(line()).not.toContain("can go on from");
  });

  /** M81 before and after the two panels of M42, by the clock of wherever the test runs, seen from that longitude. */
  const [from81, to81, again, ends] = [local(22, 20, 0), local(22, 21, 40), local(22, 23, 5), local(23, 1, 5)];
  const [first42, second42] = [local(22, 21, 40), local(22, 22, 22)];
  const around = (plan: Body, on: "first" | "M42" | "ready"): Body => {
    const items = plan["items"] as Body[];
    const panel = (n: number) => items.findIndex((i) => (i["panel"] as Body | undefined)?.["number"] === n);
    const run = (item: number, start: number, end: number) => ({
      item,
      start,
      stacking_from: start + 240,
      end,
      until: "share",
    });
    const expected = [
      ...(on === "M42" ? [] : [run(0, from81, to81)]),
      run(panel(2), first42, second42),
      run(panel(1), second42, again),
      run(0, again, ends),
    ];
    const current = on === "ready" ? null : expected[0]!.item;
    return {
      ...plan,
      expected,
      night: { end: local(23, 6, 0), sunrise: local(23, 7, 0) },
      ...(current != null && {
        state: "running",
        current: { item: current, target: items[current]!["name"], run: "r" },
      }),
    };
  };
  const listed = () =>
    planOf(
      [
        { target: "M81", keep_subs: true, duration_s: 212 * 60 },
        { target: "M42", keep_subs: true, duration_s: 38 * 60, mosaic: { columns: 2, rows: 1, grid: GRID } },
      ] as PlanRequestItem[],
      from81,
    );
  const there = (at: number) => (n: Recorded) => {
    n.session.time = at;
    n.session["site"] = { lat_deg: 35, lon_deg: -new Date(2026, 11, 22).getTimezoneOffset() / 4 };
  };
  const said = (words: string) => words.replace(/ (?=[AP]M)/g, "\u00a0");

  it("shows a target before and after a mosaic with both its times, in two pieces (US10-S9)", async () => {
    history.replaceState(null, "", "/#night");
    await begin(evening(there(local(22, 19, 30)), local(22, 19, 30)), around(listed(), "ready"));
    await waitFor(() => expect(row(/^Bode's Galaxy/)).toBeTruthy());
    const when = () => row(/^Bode's Galaxy/).querySelector(".when")!.textContent;
    await waitFor(() => expect(when()).toMatch(new RegExp(`^${said("8:00 to 9:40 PM, then 11:05 PM to 1:05 AM")}, `)));
    /** Where each piece in yellow begins and ends. */
    const pieces = () =>
      [...document.querySelectorAll("path.plan")].map((path) => {
        const xs = [...path.getAttribute("d")!.matchAll(/[ML]([\d.]+) /g)].map((m) => Number(m[1]));
        return [xs[0]!, xs.at(-1)!] as const;
      });
    await waitFor(() => expect(pieces()).toHaveLength(2));
    const [early, late] = pieces();
    await press(row(/^Orion Nebula/));
    await waitFor(() => expect(pieces()).toHaveLength(1));
    const [[from, to]] = pieces() as [readonly [number, number]];
    expect(from).toBeGreaterThan(early![1]);
    expect(to).toBeLessThan(late![0]);
  });

  it.each([
    ["on the first time", local(22, 20, 30), "first", "Until 9:40 PM, then from 11:05 PM"],
    ["while M42 is on", local(22, 22, 0), "M42", "11:05 PM to 1:05 AM"],
  ] as const)("says both of its times while the list runs, %s (US10-S9)", async (_, at, on, words) => {
    const plan = around(listed(), on);
    await begin(onIt(plan, at), plan);
    const m81 = () =>
      screen
        .getAllByRole("listitem")
        .filter((li) => li.closest(".gear") != null)
        .map((li) => li.textContent)
        .find((text) => text!.startsWith("M81"));
    await waitFor(() => expect(m81()).toBe(`M81 Bode's Galaxy${said(words)}`));
  });
});
