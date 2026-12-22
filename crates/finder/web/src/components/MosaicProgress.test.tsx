// 095 US5's oracles are its scenarios' literal words and request bodies, and the fixtures of
// test/mosaicViews.ts; comparisons are exact, times by their `dateTime`.
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { imagePlan } from "../test/imagePlan";
import { TIME } from "../test/imageViews";
import {
  mosaicNight,
  PLAN_MOSAIC,
  PLAN_MOSAIC_CUT,
  PLAN_MOSAIC_ENDED,
  PLAN_MOSAIC_RETRIES,
  PLAN_MOSAIC_RUNNING,
  SETUP_UNLINED,
} from "../test/mosaicViews";
import { V_PLAN_STACKING } from "../test/planViews";

afterEach(() => {
  vi.unstubAllGlobals();
});

type Rig = ReturnType<typeof imagePlan>;
const START = "/api/imaging/plan/start";
const PLAN = "/api/imaging/plan";
const CARRY_WORDS =
  "Carry on keeps what is stacked. Planning the list again, or changing it, starts the count again; saved stacks stay.";
const CUT_WORDS =
  "A run that was cut off keeps its subs but may have no stack: look in its folder, and stack the subs outside the console if there is none.";
const region = () => screen.findByRole("region", { name: "Imaging plan" });
const inRegion = async () => within(await region());
const sent = (rig: Rig, method: string, url: string) =>
  rig.fetch.mock.calls.filter(([path, init]) => String(path) === url && (init?.method ?? "GET") === method);
const follows = (first: HTMLElement, second: HTMLElement) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
const rows = (table: HTMLElement) =>
  within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell"));
const entries = () => within(screen.getByRole("list", { name: "Panels of M42" })).getAllByRole("listitem");
const words = () => entries().map((entry) => entry.textContent);
const times = (element: Element) => [...element.querySelectorAll("time")].map((time) => time.getAttribute("datetime"));
const iso = (t: number) => new Date(t * 1000).toISOString();

describe("a mosaic's progress", () => {
  it("US5-S1: a running mosaic is one row, with a map of its nine panels under it", async () => {
    imagePlan(PLAN_MOSAIC_RUNNING, { view: V_PLAN_STACKING });
    const plan = await inRegion();
    expect(plan.getByRole("status").textContent!.startsWith("Imaging M42, panel 9 of 3 × 3.")).toBe(true);

    const table = plan.getByRole("table", { name: "Progress" });
    const body = rows(table);
    expect(body).toHaveLength(1);
    const [name, stacked, state] = body[0]!;
    expect(within(name!).getByText("M42 mosaic, 3 × 3")).toBeTruthy();
    expect(stacked!.textContent).toBe("2 of 8 panels done");
    expect(state!.textContent).toBe("imaging now");

    const map = plan.getByRole("list", { name: "Panels of M42" });
    expect(follows(table, map)).toBe(true);
    expect(map.style.gridTemplateColumns).toMatch(/^repeat\(3,/);
    expect(words()).toEqual([
      "1: waiting",
      "2: waiting",
      "3: done",
      "4: waiting",
      "5: waiting",
      "6: done",
      "7: left out",
      "8: waiting",
      "9: imaging now, 12 of 20 min",
    ]);
    expect(entries().map((entry) => entry.getAttribute("aria-current"))).toEqual([...Array(8).fill(null), "true"]);
    expect(plan.queryByText(CUT_WORDS)).toBeNull();
  });

  it("US5-S2: a waiting panel says its failed runs and its runs cut off", async () => {
    imagePlan(PLAN_MOSAIC_RETRIES);
    await region();
    expect(words().slice(0, 2)).toEqual(["1: waiting, 1 failed run", "2: waiting, 1 failed run, 2 runs cut off"]);
  });

  it("FR-009: a panel begun and not done gives its subs, and a mosaic is one target beside another", async () => {
    const [m45, first, second, ...others] = PLAN_MOSAIC.items;
    const inSubs = { duration_s: null, subs: 101 };
    const items = [
      m45!,
      { ...first!, ...inSubs },
      { ...second!, ...inSubs, stacked_subs: 40, stacked_s: 400, runs: 1 },
      ...others,
    ];
    const current = { item: 1, target: first!.target, run: "run-1", stacking_since: null };
    imagePlan({ ...PLAN_MOSAIC, state: "running", items, current });
    let plan = await inRegion();
    expect(words().slice(0, 3)).toEqual(["1: imaging now, 0 of 101 subs", "2: waiting, 40 of 101 subs", "3: waiting"]);
    const body = rows(plan.getByRole("table", { name: "Progress" }));
    expect(body).toHaveLength(2);
    expect(within(body[0]![0]!).getByText("M45")).toBeTruthy();
    expect(body[1]![1]!.textContent).toBe("0 of 8 panels done");

    cleanup();
    imagePlan({ ...PLAN_MOSAIC, state: "running", current: { ...current, item: 0 } });
    plan = await inRegion();
    expect(plan.getByRole("status").textContent!.startsWith("Imaging M45, target 1 of 2.")).toBe(true);
    expect(rows(plan.getByRole("table", { name: "Progress" }))[1]![2]!.textContent).toBe("");
  });

  it("US5-S8: a done panel says its run cut off, and one sentence says what that leaves", async () => {
    imagePlan(PLAN_MOSAIC_CUT);
    const plan = await inRegion();
    expect(entries()[1]!.textContent).toBe("2: done, 1 run cut off");
    expect(plan.getAllByText(CUT_WORDS)).toHaveLength(1);
  });
});

describe("the night ahead with a mosaic", () => {
  it.each([
    [3, "M42 mosaic · 6 of 9 panels", "M42 mosaic: 3 panels are left for another night."],
    [1, "M42 mosaic · 8 of 9 panels", "M42 mosaic: 1 panel is left for another night."],
    [0, "M42 mosaic · 9 of 9 panels", null],
  ])("US5-S3: with %i left, one line for the mosaic and one sentence", async (left, line, sentence) => {
    const view = mosaicNight(left);
    imagePlan(view);
    fireEvent.click(await screen.findByRole("button", { name: "Imaging plan" }));
    const plan = await inRegion();
    const lines = within(plan.getByRole("list", { name: "The night ahead" })).getAllByRole("listitem");
    expect(lines).toHaveLength(2);
    expect(lines[0]!.textContent!.endsWith(line), lines[0]!.textContent!).toBe(true);
    expect(times(lines[0]!)).toEqual([iso(TIME), iso(view.night!.end)]);
    expect(lines[1]!.textContent!.endsWith("M45 · until its share is done"), lines[1]!.textContent!).toBe(true);
    expect(times(lines[1]!)).toEqual([iso(TIME + 4320), iso(TIME + 8160)]);

    if (sentence) expect(plan.getByText(sentence)).toBeTruthy();
    else expect(plan.queryByText(/left for another night/)).toBeNull();
    expect(plan.queryByText(/falls short|gets no run/)).toBeNull();
    expect(plan.queryByText("Every target gets its share.") !== null).toBe(left === 0);
  });
});

describe("Carry on", () => {
  it("US5-S4: an ended plan with a target not done offers Carry on first, which sends carry_on", async () => {
    const rig = imagePlan(PLAN_MOSAIC_ENDED);
    const plan = await inRegion();
    const carry = plan.getByRole("button", { name: "Carry on" });
    expect(follows(carry, plan.getByRole("button", { name: "Plan this list again" }))).toBe(true);
    expect(plan.getByText(CARRY_WORDS)).toBeTruthy();
    expect(plan.queryByRole("button", { name: "Start imaging plan" })).toBeNull();

    fireEvent.click(carry);
    await waitFor(() => expect(sent(rig, "POST", START)).toHaveLength(1));
    expect(sent(rig, "POST", START)[0]![1]!.body).toBe('{"carry_on":true}');
    expect(sent(rig, "PUT", PLAN)).toHaveLength(0);
  });

  it("US5-S5: an ended plan with every target done has no Carry on", async () => {
    const items = PLAN_MOSAIC_ENDED.items.map((item) => ({ ...item, stacked_s: 1200, done: true }));
    imagePlan({ ...PLAN_MOSAIC_ENDED, items });
    const plan = await inRegion();
    expect(plan.getByRole("button", { name: "Plan this list again" })).toBeTruthy();
    expect(plan.queryByRole("button", { name: "Carry on" })).toBeNull();
    expect(plan.queryByText(CARRY_WORDS)).toBeNull();
  });

  it("US5-S6: Carry on asks about a step not done, and Start anyway carries on", async () => {
    const rig = imagePlan(PLAN_MOSAIC_ENDED, { setup: SETUP_UNLINED });
    const plan = await inRegion();
    fireEvent.click(plan.getByRole("button", { name: "Carry on" }));
    const group = within(await plan.findByRole("group", { name: "Not done on Start" }));
    expect(
      group.getByText("Not done on Start: Line up. Start the imaging plan anyway? Its runs will not ask again."),
    ).toBeTruthy();
    expect(sent(rig, "POST", START)).toHaveLength(0);

    fireEvent.click(group.getByRole("button", { name: "Start anyway" }));
    await waitFor(() => expect(sent(rig, "POST", START)).toHaveLength(1));
    expect(sent(rig, "POST", START)[0]![1]!.body).toBe('{"carry_on":true}');
  });
});
