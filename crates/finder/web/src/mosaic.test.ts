import { beforeEach, describe, expect, it } from "vitest";
import type { PlanView } from "./api";
import { recalled, rememberDone } from "./finished";
import { tonightsRows } from "./got";
import {
  asked,
  fitting,
  followed,
  gridFor,
  gridOf,
  lasts,
  lessFor,
  longer,
  panels,
  partOf,
  placeOf,
  sized,
  tally,
  tapped,
  type Grid,
} from "./mosaic";
import {
  asking,
  expected,
  listOf,
  loss,
  nameOf,
  needOf,
  nightView,
  panelsOf,
  places,
  share,
  stepped,
  unfinished,
} from "./several";
import { SIGHTS } from "./sky/sights";

const MIN = 60;
const H = 3600;
const T = Date.UTC(2026, 11, 23, 2, 0) / 1000;
/** The evening after. */
const NEXT = T + 24 * H;
const M42: Grid = { around: "M42", columns: 3, rows: 3, less: {}, step: 19 };
const sight = (id: string) => SIGHTS.find((s) => s.id === id)!;
/** The console's cell while it knows no angle, for the camera of its tests. */
const CELL = { angle: 0, step: [19, 19] as [number, number], fixed: false };
const FRAME: [number, number] = [45.1, 30.1];

/**
 * A plan the way the console answers, with one mosaic of `grid` at `each` seconds, and M81 after it for an hour.
 * `got`: seconds each panel has, by number. Read off a simulator's own answers.
 */
function plan(grid: Grid, each: number, got: Record<number, number> = {}, more: Partial<PlanView> = {}): PlanView {
  const { mosaic } = { mosaic: asked(grid) };
  const kept = Array.from({ length: grid.columns * grid.rows }, (_, i) => i + 1).filter(
    (i) => !mosaic.leave_out?.includes(i),
  );
  const seconds = (i: number) =>
    mosaic.half?.includes(i) ? each / 2 : mosaic.stars_only?.includes(i) ? Math.max(300, each / 4) : each;
  const item = (name: string, duration_s: number, stacked_s: number) => ({
    target: name,
    name,
    duration_s,
    keep_subs: false,
    stacked_s,
    stacked_subs: stacked_s / 30,
    runs: stacked_s > 0 ? 1 : 0,
    failures: 0,
    done: stacked_s >= duration_s,
    ...(stacked_s >= duration_s && { saved_runs: ["2026-12-22T20-40-00"] }),
    expected_s: duration_s,
    short: false,
  });
  const items = [
    ...kept.map((i) => ({
      ...item(`${grid.around} at ${i}`, seconds(i), got[i] ?? 0),
      panel: { mosaic: 0, number: i },
    })),
    item("M81", H, 0),
  ];
  let from = T;
  const order = kept
    .map((i, at) => ({ at, column: (i - 1) % grid.columns, i }))
    .sort((a, b) => b.column - a.column || b.i - a.i)
    .map(({ at }) => at);
  return {
    state: "ready",
    by: "page",
    items,
    mosaics: [
      {
        name: grid.around,
        columns: grid.columns,
        rows: grid.rows,
        step_arcmin: grid.step,
        covers_arcmin: [grid.columns * grid.step, grid.rows * grid.step],
        panels: Array.from({ length: grid.columns * grid.rows }, (_, i) => {
          const at = kept.indexOf(i + 1);
          return at < 0 ? null : at;
        }),
        request: { target: grid.around, mosaic, duration_s: each, keep_subs: false },
      },
    ],
    expected: [...order, kept.length]
      .filter((i) => !items[i]!.done)
      .map((i) => {
        const start = from;
        from += 240 + items[i]!.duration_s - items[i]!.stacked_s;
        return { item: i, start, stacking_from: start + 240, end: from, until: "share" };
      }),
    current: null,
    rest_at_end: true,
    disk: { need_bytes: 9e9, free_bytes: 9e11 },
    message: "",
    ...more,
  } as unknown as PlanView;
}

describe("how a mosaic begins", () => {
  it("puts its panels as far apart as the console says", () => {
    expect(gridFor(sight("M42"), CELL, FRAME).laid).toEqual(CELL);
    expect(gridFor(sight("M42"), { ...CELL, step: [38.8, 18.7] }, FRAME).laid!.step).toEqual([38.8, 18.7]);
  });

  it("covers what is larger than the frame, and surrounds what is not", () => {
    const of = (id: string) => (({ columns, rows }) => [columns, rows])(gridFor(sight(id), CELL, FRAME));
    expect(of("M42")).toEqual([3, 3]);
    expect(of("M1")).toEqual([3, 3]);
    // Long ones, one of them lying down.
    expect(of("M33")).toEqual([2, 3]);
    expect(of("M8")).toEqual([2, 1]);
    for (const s of SIGHTS) {
      const { columns, rows } = gridFor(s, CELL, FRAME);
      expect(columns * rows, s.id).toBeGreaterThan(1);
      expect(columns * rows, s.id).toBeLessThanOrEqual(16);
    }
  });

  it("is no larger than there is room for on the list", () => {
    const { columns, rows } = gridFor(sight("M42"), CELL, FRAME, 5);
    expect(columns * rows).toBeLessThanOrEqual(5);
    expect(columns * rows).toBeGreaterThan(1);
  });
});

describe("what its panels get", () => {
  it("is all, half, a quarter that is worth beginning, or nothing", () => {
    expect([undefined, "half", "stars", "out", "done"].map((l) => partOf(l as never, 40 * MIN) / MIN)).toEqual([
      40, 20, 10, 0, 0,
    ]);
    expect(partOf("stars", 12 * MIN)).toBe(5 * MIN);
  });

  it("goes round with a tap on it, past what would make no difference", () => {
    const round = (grid: Grid, each: number, times: number) => {
      const seen = [];
      for (let i = 0; i < times; i += 1) seen.push((grid = tapped(grid, 1, each)).less[1]);
      return seen;
    };
    expect(round(M42, 40 * MIN, 4)).toEqual(["half", "stars", "out", undefined]);
    // Half of less than ten minutes is not worth beginning, and at five a quarter is the same again.
    expect(round(M42, 9 * MIN, 3)).toEqual(["stars", "out", undefined]);
    expect(round(M42, 5 * MIN, 2)).toEqual(["out", undefined]);
  });

  it("comes back to done with the last tap when that is what it was, which is no gap", () => {
    const was: Grid = { ...M42, less: { 9: "done", 1: "out" }, finished: [9] };
    let grid = was;
    const seen = [1, 2, 3, 4].map(() => (grid = tapped(grid, 9, 40 * MIN)).less[9]);
    expect(seen).toEqual([undefined, "half", "stars", "done"]);
    expect(grid).toEqual(was);
  });

  it("is only as much of it as makes up for what a panel has already", () => {
    // Half an hour each, and it can be told to take all of that, half of it or a quarter.
    const rest = [0, 10, 14, 15, 20, 22, 23, 29].map((had) => lessFor(undefined, 30 * MIN, had * MIN));
    expect(rest).toEqual([undefined, undefined, undefined, "half", "half", "half", "stars", "stars"]);
    // One that was to have half lacks less, and one that is left out or finished lacks nothing.
    expect(lessFor("half", 40 * MIN, 12 * MIN)).toBe("stars");
    expect([lessFor("out", 30 * MIN, 20 * MIN), lessFor("done", 30 * MIN, 20 * MIN)]).toEqual(["out", "done"]);
    // Less than five minutes of it is not worth going there for.
    expect(lessFor(undefined, 10 * MIN, 9 * MIN)).toBe("stars");
    expect(partOf("stars", 10 * MIN)).toBe(5 * MIN);
  });

  it("goes round only through what would make a difference to one that has some of it", () => {
    let grid = M42;
    const seen = [1, 2, 3, 4].map(() => (grid = tapped(grid, 6, 30 * MIN, 20 * MIN)).less[6]);
    // All of it comes to a quarter of an hour more, and half of it to the least there is. A quarter is that again.
    expect(seen).toEqual(["half", "out", undefined, "half"]);
  });

  it("never comes to nothing at all", () => {
    const two: Grid = { ...M42, columns: 2, rows: 1, less: { 2: "out" } };
    let one = two;
    for (let i = 0; i < 4; i += 1) {
      one = tapped(one, 1, 40 * MIN);
      expect(panels(one)).toBe(1);
    }
  });

  it("starts again when there are more or fewer of them: the numbers are other places then", () => {
    expect(sized({ ...M42, less: { 1: "out" } }, 4, 3)).toEqual({ ...M42, columns: 4, less: {} });
  });

  it("is as long as the console takes for them, with four minutes to get to each", () => {
    expect(lasts(M42, 20 * MIN)).toBe(9 * 24 * MIN - 4 * MIN);
    expect(lasts({ ...M42, less: { 1: "out", 2: "half", 3: "stars" } }, 20 * MIN)).toBe((6 * 24 + 14 + 9 - 4) * MIN);
  });

  it("is shorter by what the panels have, where the console goes on with them", () => {
    const had = { 9: 12 * MIN, 5: 4 * MIN };
    expect(lasts(M42, 20 * MIN, had)).toBe(lasts(M42, 20 * MIN) - 16 * MIN);
    expect([had, undefined].map((had) => fitting(M42, 20 * MIN, 110 * MIN, had))).toEqual([5, 4]);
  });

  it("fits as often as there is time for, one after the other", () => {
    expect(fitting(M42, 20 * MIN, lasts(M42, 20 * MIN))).toBe(9);
    expect(fitting(M42, 20 * MIN, 2 * H)).toBe(5);
    expect(fitting(M42, 20 * MIN, 4 * MIN)).toBe(0);
  });

  it("is changed in steps that grow with it, and not below what half of them needs", () => {
    expect(longer(M42, 20 * MIN, true)).toBe(25 * MIN);
    expect(longer(M42, 40 * MIN, true)).toBe(50 * MIN);
    expect(longer(M42, 40 * MIN, false)).toBe(30 * MIN);
    expect(longer(M42, 5 * MIN, false)).toBeUndefined();
    expect(longer({ ...M42, less: { 1: "half" } }, 10 * MIN, false)).toBeUndefined();
  });
});

describe("a mosaic and the console", () => {
  it("is asked for as one, and comes back as it was", () => {
    const grid: Grid = { ...M42, less: { 3: "half", 7: "stars", 9: "out" } };
    expect(asked(grid)).toEqual({ columns: 3, rows: 3, step_arcmin: 19, half: [3], stars_only: [7], leave_out: [9] });
    expect(gridOf(plan(grid, 20 * MIN).mosaics![0]!)).toEqual(grid);
  });

  it("says which of its panels are done, which one is on, and which are left out", () => {
    const at = plan({ ...M42, less: { 1: "out" } }, 20 * MIN, { 9: 20 * MIN, 6: 7 * MIN });
    const on = at.items.findIndex((i) => i.panel?.number === 6);
    const now = { ...at, state: "running", current: { item: on } } as unknown as PlanView;
    const states = followed(now, 0).map((p) => p.state);
    expect(states).toEqual(["out", "ahead", "ahead", "ahead", "ahead", "now", "ahead", "ahead", "done"]);
    expect(followed(now, 0)[5]).toMatchObject({ seconds: 7 * MIN, photos: 14 });
    expect(tally(now, 0)).toEqual({ done: 1, all: 8 });
    expect(placeOf(now, now.items[on]!)).toBe("panel 6 of 9");
    expect(nameOf(now, on)).toBe("M42, panel 6 of 9");
    // Its time is up and the next has not begun: it is still that one.
    const last = structuredClone(now);
    last.items[on]!.done = true;
    expect(nameOf(last, on)).toBe("M42, panel 6 of 9");
  });

  it("counts a panel only when there is a picture of it: under cloud its time goes by as well", () => {
    const every = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i + 1, 20 * MIN]));
    const at = plan(M42, 20 * MIN, every, { state: "ended" });
    expect(unfinished(at, NEXT)).toBe(false);
    Object.assign(at.items[5]!, { stacked_subs: 0, saved_runs: undefined });
    expect(followed(at, 0)[5]).toEqual({ number: 6, state: "ahead", seconds: 0, photos: 0 });
    expect(tally(at, 0)).toEqual({ done: 8, all: 9 });
    expect(unfinished(at, NEXT)).toBe(true);
    expect(asked(listOf(at)[0]!.grid!).leave_out).toEqual([1, 2, 3, 4, 5, 7, 8, 9]);
  });
});

describe("a mosaic on tonight's list", () => {
  const both = plan(M42, 20 * MIN);

  it("is one of the targets, however many panels it has", () => {
    expect(listOf(both).map((w) => w.id)).toEqual(["M42 mosaic", "M81"]);
    const turns = expected(both);
    expect(turns.map((t) => [t.id, t.each ?? null, t.fit ?? null])).toEqual([
      ["M42 mosaic", 20 * MIN, 9],
      ["M81", null, null],
    ]);
    // From its first panel to its last.
    expect(turns[0]).toMatchObject({ start: T, end: T + 9 * 24 * MIN });
    expect(nightView(turns, { away: true, sunset: null, disk: both.disk }).title).toMatch(/^2 targets, until/);
  });

  it("goes back to the console whole", () => {
    const [mosaic, m81] = asking(expected(both), true);
    expect(mosaic).toEqual({
      target: "M42",
      mosaic: { columns: 3, rows: 3, step_arcmin: 19 },
      keep_subs: false,
      duration_s: 20 * MIN,
    });
    expect(m81).toEqual({ target: "M81", keep_subs: false, duration_s: H });
    // Whether to keep every photo is asked of each, unless that is changed for the whole list.
    const bare = expected(both).map(({ keep: _, ...t }) => t);
    expect(asking(bare, true).map((i) => i.keep_subs)).toEqual([true, true]);
  });

  it("is given its time by the panel, and shares the night with the others", () => {
    const wants = (own?: number) => [
      { id: "M42 mosaic", grid: M42, from: T, until: T + 7 * H, ...(own != null && { own }) },
      { id: "M81", from: T, until: T + 11 * H },
    ];
    const [mosaic, m81] = share(wants(), T);
    expect(mosaic).toMatchObject({ id: "M42 mosaic", start: T, fit: 9 });
    expect(mosaic!.each! % (5 * MIN)).toBe(0);
    expect(m81!.start).toBeGreaterThanOrEqual(mosaic!.end!);
    const [asked] = share(wants(30 * MIN), T);
    expect(asked).toMatchObject({ each: 30 * MIN, seconds: lasts(M42, 30 * MIN) });
    expect(stepped(asked!, true, T + 7 * H)).toBe(40 * MIN);
    expect(stepped(asked!, false, T + 7 * H)).toBe(25 * MIN);
  });

  it("is as many of the night's twenty as it has panels", () => {
    const big: Grid = { around: "M31", columns: 4, rows: 3, less: { 1: "out", 2: "done" }, step: 19 };
    const night = (grids: Grid[]) =>
      nightView(
        grids.map((grid) => ({ id: `${grid.around} mosaic`, grid, start: T, end: T + H, seconds: H, asked: H })),
        { away: true, sunset: null },
      );
    expect(places([{ grid: M42 }, { grid: big }, {}])).toBe(20);
    expect(night([M42, big]).main).toBeDefined();
    const over = night([M42, big, { ...M42, around: "M81", columns: 1, rows: 2 }]);
    expect(over.line).toBe("There is room for 20 on one night's list, and every panel is one. Take 1 off.");
    expect(over.main).toBeUndefined();
  });

  it("waits for another night when it is too low, and that is no reason to take it off", () => {
    const low = (...ids: string[]) =>
      nightView(
        ids.map((id) => ({
          ...{ id, start: null, end: null, seconds: 0, asked: H },
          ...(id.endsWith("mosaic") && { grid: M42, each: 20 * MIN, fit: 0 }),
        })),
        { away: true, sunset: null, low: ids },
      ).line;
    expect(low("M42 mosaic")).toBe("M42 mosaic is too low for the rest of tonight. It waits for another night.");
    expect(low("M42 mosaic", "M45")).toBe("M45 is too low for the rest of tonight. Take it off the list.");
  });

  it("takes as much of the disk as the console says of it once it has begun", () => {
    const camera = { width: 4944, height: 3284 };
    const turns = share(
      [
        { id: "M42 mosaic", grid: M42, own: 20 * MIN, from: T, until: T + 7 * H },
        { id: "M81", own: H, from: T, until: T + 11 * H },
      ],
      T,
    );
    const at = { exposure_ms: 30_000, binning: 1 };
    const [stack, photo] = [260_318_656, 2 * 4944 * 3284];
    // Ten pictures, and for a while the photos of the one that takes the longest.
    expect(needOf(turns, false, camera, at)).toBe(10 * stack + 120 * photo);
    expect(needOf(turns, true, camera, at)).toBe(10 * stack + (9 * 40 + 120) * photo);
    expect(needOf(turns, true, camera, { ...at, binning: 2 })).toBeLessThan(needOf(turns, true, camera, at) / 3);
    expect(needOf([{ ...turns[0]!, start: null }], true, camera, at)).toBe(0);
  });

  it("says how many of its panels there is time for tonight", () => {
    const [mosaic] = share([{ id: "M42 mosaic", grid: M42, own: H, from: T, until: T + 4 * H }], T);
    expect(mosaic).toMatchObject({ each: H, fit: 3 });
    const said = nightView([mosaic!], { away: true, sunset: null, disk: both.disk });
    expect(said.line).toBe("6 panels are left for another night. Then the telescope puts itself away.");
  });
});

describe("a mosaic on a second night", () => {
  const got = { 9: 20 * MIN, 6: 20 * MIN, 3: 20 * MIN, 8: 20 * MIN, 5: 12 * MIN };
  const stopped = plan(M42, 20 * MIN, got, { state: "ended" });

  it("is still on the list, with what is left of it", () => {
    expect(unfinished(stopped, NEXT)).toBe(true);
    const [mosaic, m81] = listOf(stopped);
    expect(mosaic).toMatchObject({ id: "M42 mosaic", own: 20 * MIN });
    expect(mosaic!.grid!.less).toEqual({ 9: "done", 6: "done", 3: "done", 8: "done" });
    expect(m81).toMatchObject({ id: "M81", own: H });
    expect(panels(mosaic!.grid!)).toBe(5);
  });

  it("leaves nothing on the list when every panel is done, or when there was no mosaic on it", () => {
    const all = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i + 1, 20 * MIN]));
    expect(unfinished(plan(M42, 20 * MIN, all, { state: "ended" }), NEXT)).toBe(false);
    const single = { ...stopped, items: stopped.items.slice(-1), mosaics: [] } as PlanView;
    expect(unfinished(single, NEXT)).toBe(false);
    expect(unfinished(null, NEXT)).toBe(false);
  });

  it("says what would be lost with it, once there is something to lose", () => {
    expect(loss([{ id: "M42 mosaic", grid: M42 }, { id: "M81" }])).toBeUndefined();
    expect(loss(listOf(stopped))).toBe("4 of the M42 mosaic's 9 panels are done. It would have to start over.");
  });

  it("takes as long as it took so far when it was asked for by the number of its photos", () => {
    const by = structuredClone(stopped) as unknown as { mosaics: { request: object }[]; items: object[] };
    Object.assign(by.mosaics[0]!.request, { duration_s: undefined, subs: 40 });
    // The console says of a night that is over only what was photographed.
    for (const item of by.items) Object.assign(item, { duration_s: undefined, subs: 40, expected_s: 0 });
    const [mosaic, m81] = listOf(by as unknown as PlanView);
    expect(mosaic).toMatchObject({ own: 20 * MIN, subs: 40 });
    expect(m81).toMatchObject({ own: 20 * MIN, subs: 40 });
    // Without a single photo nobody knows yet. It gets its share of the night.
    for (const item of by.items) Object.assign(item, { stacked_s: 0, stacked_subs: 0, done: false });
    expect(listOf(by as unknown as PlanView).map((w) => w.own)).toEqual([undefined, undefined]);
  });

  it("says in one row how far it got", () => {
    expect(tonightsRows(stopped).map((r) => [r.name, r.of, r.state, r.words])).toEqual([
      ["M42 mosaic", "M42", "ahead", "4 of 9 panels"],
      ["M81", "M81", "ahead", "Nothing"],
    ]);
  });

  it("counts how many of those that are left there is time for", () => {
    const grid = listOf(stopped)[0]!.grid!;
    expect([5, 2, 0, undefined].map((fit) => panelsOf({ grid, fit }))).toEqual([
      "5 panels left",
      "2 of the 5 left",
      "none of the 5 left",
      "5 panels left",
    ]);
    expect([9, 2].map((fit) => panelsOf({ grid: M42, fit }))).toEqual(["9 panels", "2 of 9 panels"]);
  });

  describe("after its list was changed", () => {
    beforeEach(() => localStorage.clear());
    const [mosaic] = listOf(stopped);
    /** The console begins anew with what it is told, and knows of the finished ones only that they are left out. */
    const anew = plan(mosaic!.grid!, 20 * MIN);

    it("leaves out what is done, and this phone remembers why", () => {
      expect(asked(mosaic!.grid!).leave_out).toEqual([3, 6, 8, 9]);
      expect(tally(recalled(anew), 0)).toEqual({ done: 0, all: 5 });
      rememberDone([mosaic!.grid!]);
      expect(tally(recalled(anew), 0)).toEqual({ done: 4, all: 9 });
      expect(gridOf(recalled(anew).mosaics![0]!)).toEqual(mosaic!.grid!);
      expect(nameOf(recalled(anew), 0)).toBe("M42, panel 1 of 9");
    });

    it("says nothing of how long all of it took: some of those hours are in a list that is gone", () => {
      const every = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i + 1, 20 * MIN]));
      const words = (p: PlanView) => tonightsRows(p)[0]!.words;
      expect(words(plan(M42, 20 * MIN, every, { state: "ended" }))).toBe("9 panels, 3 h");
      rememberDone([mosaic!.grid!]);
      expect(words(recalled(plan(mosaic!.grid!, 20 * MIN, every, { state: "ended" })))).toBe("9 panels");
    });

    it("doesn't call one done that has been asked for again on another phone", () => {
      rememberDone([mosaic!.grid!]);
      const other = recalled(plan({ ...M42, less: { 9: "out" } }, 20 * MIN));
      expect(tally(other, 0)).toEqual({ done: 0, all: 8 });
    });

    it("forgets it when the same mosaic is begun afresh", () => {
      rememberDone([mosaic!.grid!]);
      rememberDone([{ ...M42, less: { 9: "out" } }]);
      const fresh = recalled(plan({ ...M42, less: { 9: "out" } }, 20 * MIN));
      expect(tally(fresh, 0)).toEqual({ done: 0, all: 8 });
    });
  });
});

describe("a panel that another night left half done", () => {
  /** Of half an hour each, one is finished and the next one has twenty minutes in a picture. */
  const left = plan(M42, 30 * MIN, { 9: 30 * MIN, 6: 20 * MIN }, { state: "ended" });
  const six = (p: PlanView) => p.items.find((i) => i.panel?.number === 6)!;
  six(left).saved_runs = ["2026-12-22T21-20-00"];
  const mosaic = listOf(left)[0]!;
  const want = { ...mosaic, from: T, until: T + 10 * H };

  it("is known by what it has, once there is a picture of that", () => {
    expect(mosaic).toMatchObject({ own: 30 * MIN, had: { 6: 20 * MIN } });
    const none = structuredClone(left);
    delete six(none).saved_runs;
    expect(listOf(none)[0]!.had).toBeUndefined();
  });

  it("takes only what it lacks where the console goes on with the list", () => {
    const [turn] = share([{ ...want, goesOn: true }], T);
    expect(turn).toMatchObject({ fit: 8, seconds: (7 * 30 + 10 + 7 * 4) * MIN });
  });

  it("is asked for half of its time in a list that is made anew, which makes up for the rest", () => {
    const turns = share([want], T);
    expect(turns[0]).toMatchObject({ fit: 8, seconds: (7 * 30 + 15 + 7 * 4) * MIN });
    expect(asking(turns, true)[0]).toMatchObject({ duration_s: 30 * MIN, mosaic: { half: [6], leave_out: [9] } });
    // It is still on the list as what it was: with another time each it would lack something else.
    expect(turns[0]).toMatchObject({ had: { 6: 20 * MIN }, grid: { less: { 9: "done" } } });
    const longer = share([{ ...want, own: 60 * MIN }], T);
    expect(asking(longer, true)[0]!.mosaic).toEqual({ columns: 3, rows: 3, step_arcmin: 19, leave_out: [9] });
  });

  it("would be lost with the list, and that is said", () => {
    const m42 = { id: "M42 mosaic", grid: M42, had: { 6: 20 * MIN } };
    expect(loss([m42])).toBe("The M42 mosaic has 20 min so far. It would have to start over.");
    // Finished ones say more than that.
    expect(loss([mosaic])).toBe("1 of the M42 mosaic's 9 panels is done. It would have to start over.");
    const m31 = { id: "M31 mosaic", grid: { ...M42, around: "M31", less: { 1: "done" as const } } };
    expect(loss([m42, m31])).toBe(
      "The M42 mosaic has 20 min so far and 1 of the M31 mosaic's 9 panels is done. They would have to start over.",
    );
  });
});
