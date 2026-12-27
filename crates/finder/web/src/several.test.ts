import { describe, expect, it } from "vitest";
import type { PlanView } from "./api";
import { tonightsRows } from "./got";
import {
  goesFurther,
  addView,
  asking,
  between,
  comesTo,
  expected,
  few,
  hoursOf,
  lastList,
  listOf,
  nameOf,
  nightView,
  share,
  stepped,
  sunk,
  targetOf,
  tooLate,
  type Want,
  wholes,
} from "./several";
import { inOrder } from "./mosaic";

const H = 3600;
/** A night of ten hours from `T`; each target is up from and until so many hours into it. */
const T = 1_797_990_000;
const want = (id: string, from: number, until: number, own?: number | null): Want => ({
  id,
  from: T + from * H,
  until: T + until * H,
  ...(own !== undefined && { own }),
});
const hours = (turns: ReturnType<typeof share>) => turns.map((t) => [t.id, t.asked == null ? "rest" : t.asked / H]);

describe("a night shared out", () => {
  it("gives everyone the same, and what is left to the last", () => {
    const turns = share([want("A", 0, 10), want("B", 0, 10), want("C", 0, 10)], T);
    expect(hours(turns)).toEqual([
      ["A", 3],
      ["B", 3],
      ["C", "rest"],
    ]);
    expect(turns[2]!.end).toBe(T + 10 * H);
    // Four minutes go by on the way to each.
    expect(turns[1]!.start).toBe(T + 3 * H + 240);
  });

  it("takes the one that sinks first, first, and never asks more of it than it has", () => {
    const turns = share([want("late", 0, 10), want("low", 0, 1.5), want("mid", 0, 6)], T);
    expect(turns.map((t) => t.id)).toEqual(["low", "mid", "late"]);
    expect(turns[0]!.end).toBeLessThanOrEqual(T + 1.5 * H);
    expect(turns[0]!.seconds).toBeCloseTo(1.5 * H - 240);
    expect(turns[2]!.seconds).toBeGreaterThan(4 * H);
  });

  it("waits for one that rises late, and leaves it its time", () => {
    const turns = share([want("late", 7, 10), want("early", 0, 10)], T);
    expect(turns.map((t) => t.id)).toEqual(["early", "late"]);
    expect(turns[0]!.asked).toBeLessThanOrEqual(7 * H);
    expect(turns[1]!.seconds).toBeGreaterThan(2.5 * H);
  });

  it("leaves no hours empty that someone could have had", () => {
    // Up at once, and the last only after hours: those are for whoever comes before it, half and half.
    const turns = share([want("A", 0, 10), want("B", 0, 9), want("late", 7, 10)], T);
    expect(hours(turns)).toEqual([
      ["B", 3],
      ["A", 3.5],
      ["late", "rest"],
    ]);
    expect(turns[2]!.start).toBe(T + 7 * H);
    // One that sinks before then is there for as long as it is up.
    expect(hours(share([want("low", 0, 5.4), want("late", 7, 10)], T))).toEqual([
      ["low", "rest"],
      ["late", "rest"],
    ]);
    // What someone has said stays as it was said.
    expect(hours(share([want("A", 0, 10, H), want("late", 7, 10)], T))[0]).toEqual(["A", 1]);
  });

  it("makes shorter what it comes to, not what was asked for in vain", () => {
    // Asked for in the chat as five hours, of one that is up for two hours and a half.
    const turn = { id: "M1", start: T, end: T + 2.5 * H + 240, seconds: 2.5 * H, asked: 5 * H };
    expect(stepped(turn, false, turn.end)).toBe(2 * H);
    expect(stepped(turn, true, turn.end)).toBeUndefined();
  });

  it("knows those that no sharing will help", () => {
    const wants = [want("A", 0, 10), want("low", 0, 0.1), want("never", 10, 10)];
    expect(sunk(wants, T)).toEqual(["low", "never"]);
    expect(tooLate(T + 9.8 * H, T + 10 * H)).toBe(false);
    expect(tooLate(T + 9.9 * H, T + 10 * H)).toBe(true);
  });

  it("keeps the times someone gave, and shares the rest", () => {
    const turns = share([want("A", 0, 10, 1 * H), want("B", 0, 10), want("C", 0, 10)], T);
    expect(hours(turns)).toEqual([
      ["A", 1],
      ["B", 4],
      ["C", "rest"],
    ]);
    // For as long as it is up, wherever it stands on the list, never means that another gets nothing.
    const long = share([want("A", 0, 10, null), want("B", 0, 10)], T);
    expect(hours(long)).toEqual([
      ["B", 4.5],
      ["A", "rest"],
    ]);
  });

  it("says who is left without any", () => {
    const turns = share([want("A", 0, 10, 9.8 * H), want("B", 0, 10, 1 * H), want("gone", 0, 0)], T);
    expect(turns.filter((t) => t.start == null).map((t) => t.id)).toEqual(["B", "gone"]);
    const one = share([want("A", 2, 6)], T);
    expect(one).toMatchObject([{ id: "A", start: T + 2 * H, end: T + 6 * H, asked: null }]);
  });

  it("asks the console in its own words", () => {
    expect(asking(share([want("M42", 0, 6), want("IC 1805", 0, 10)], T), true)).toEqual([
      { target: "M42", keep_subs: true, duration_s: 4.5 * H },
      { target: "IC 1805", keep_subs: true, until_set: true },
    ]);
  });
});

describe("what a target's turn comes to", () => {
  const turn = (more: object) => ({
    id: "M42",
    from: T,
    until: T + 10 * H,
    start: T,
    end: T + H,
    seconds: H,
    asked: H,
    ...more,
  });

  it("is its time, and what was asked for where it does not get that", () => {
    expect(comesTo(turn({}))).toBe("1 h");
    expect(comesTo(turn({ asked: null, seconds: 5400 }))).toBe("1 h 30 min");
    expect(comesTo(turn({ asked: 2.5 * H, seconds: 72 * 60 }))).toBe("not 2 h 30 min");
  });

  it("is so many of its panels for a mosaic", () => {
    const grid = { around: "M31", columns: 3, rows: 2, less: {}, step: 19 };
    expect(comesTo(turn({ grid, fit: 6 }))).toBe("6 panels");
    expect(comesTo(turn({ grid, fit: 4 }))).toBe("4 of 6 panels");
  });
});

describe("a target's time", () => {
  const turn = { id: "M42", start: T, end: T + 2 * H + 240, seconds: 2 * H, asked: 2 * H };
  it("goes up and down in half hours, and past the last of them for as long as it is up", () => {
    expect(stepped(turn, true, T + 6 * H)).toBe(2.5 * H);
    expect(stepped(turn, false, T + 6 * H)).toBe(1.5 * H);
    expect(stepped(turn, true, T + 2.4 * H)).toBeNull();
    const all = { ...turn, asked: null, seconds: 2.3 * H };
    expect(stepped(all, true, T + 6 * H)).toBeUndefined();
    expect(stepped(all, false, T + 6 * H)).toBe(2 * H);
    expect(stepped({ ...turn, asked: 1800, seconds: 1800 }, false, T + 6 * H)).toBeUndefined();
  });

  it("is told with morning and evening said once where once will do", () => {
    const at = (h: number, m: number) => new Date(2026, 11, 22, h, m).getTime() / 1000;
    // Morning or evening never stands alone at the start of the next line.
    expect(between(at(21, 1), at(23, 1))).toBe("9:01 to 11:01\u00a0PM");
    expect(between(at(23, 5), at(25, 5))).toBe("11:05\u00a0PM to 1:05\u00a0AM");
  });
});

describe("the night as the console expects it", () => {
  const item = (name: string, more = {}) => ({
    target: name,
    name,
    keep_subs: true,
    expected_s: 2 * H,
    short: false,
    ...more,
  });
  const plan = (more: Partial<PlanView> = {}) =>
    ({
      state: "ready",
      items: [item("M81", { until_set: true }), item("M42", { duration_s: 2 * H })],
      expected: [
        { item: 1, start: T, stacking_from: T + 240, end: T + 2 * H + 240, until: "share" },
        { item: 0, start: T + 2 * H + 240, stacking_from: 0, end: T + 9 * H, until: "dawn" },
      ],
      disk: { need_bytes: 9e9, free_bytes: 9e11 },
      ...more,
    }) as unknown as PlanView;
  const say = (p: PlanView, more = {}) => nightView(expected(p), { away: true, sunset: null, disk: p.disk, ...more });

  it("puts them in the order they happen", () => {
    expect(expected(plan()).map((t) => [t.id, t.asked])).toEqual([
      ["M42", 2 * H],
      ["M81", null],
    ]);
  });

  it("says when it ends and what the telescope does then", () => {
    expect(say(plan()).title).toMatch(/^2 targets, until \d/);
    expect(say(plan()).line).toBe(
      "Whichever sets first goes first. After the last one the telescope puts itself away.",
    );
    expect(say(plan(), { away: false }).line).toContain("cap the tube before sunrise.");
    // Where that is known, by the hour that somebody has to be out there.
    expect(say(plan(), { away: false, sunrise: T + 10 * H }).line).toMatch(
      /cap the tube before sunrise, \d+:\d\d\s[AP]M\.$/,
    );
    const one = plan({ items: plan().items.slice(1), expected: [{ ...plan().expected[0]!, item: 0 }] });
    expect(say(one).line).toBe("Then the telescope puts itself away.");
    expect(say(plan()).main?.label).toBe("Start the night");
  });

  it("names a target of last night's list once, also where that was on it twice and framed in two ways", () => {
    const items = ["M42 30' E", "M42 30' W", "M81"].map((name) =>
      item(name, { duration_s: H, stacked_s: H, done: true }),
    );
    const over = plan({ state: "ended", ended: { at: T, reason: "done" }, items, expected: [] } as never);
    expect(lastList(over, T + 24 * H)).toMatchObject({ name: "Last night's list", of: "M42 and M81" });
    expect(lastList(over, T + 24 * H)?.list.map((w) => w.id)).toEqual(["M42 30' E", "M42 30' W", "M81"]);
  });

  it("goes on where the night was under way already, whatever there is to say about it", () => {
    const begin = "Carry on with the night";
    expect(say(plan(), { begin }).main?.label).toBe(begin);
    const full = plan({ disk: { need_bytes: 92e9, free_bytes: 60e9 } });
    expect(say(full, { begin }).main?.label).toBe("Carry on anyway");
    const soft = say(plan(), { begin, sharp: false });
    expect([soft.main?.label, soft.more[0]?.label]).toEqual(["Focus first", "Carry on anyway"]);
  });

  it("does not start by day, and says what will not work out", () => {
    const early = say(plan(), { sunset: T });
    expect(early.main).toBeUndefined();
    expect(early.line).toMatch(/^It can start after sunset, at \d/);
    const left = plan({ expected: plan().expected.slice(0, 1) });
    expect(say(left)).toMatchObject({ tone: "warn", line: "No time left for M81. Give another target less time." });
  });

  it("names one that is too low by what is the matter with it, whatever time the others have", () => {
    const left = plan({ expected: plan().expected.slice(0, 1) });
    expect(say(left, { low: ["M81"] }).line).toBe("M81 is too low for the rest of tonight. Take it off the list.");
    // With everyone at the least there is, there is nothing to give.
    const short = plan({ items: [item("M81", { until_set: true }), item("M42", { duration_s: 1800 })] as never });
    expect(say({ ...short, expected: short.expected.slice(0, 1) }).line).toBe("No time left for M81.");
  });

  it("keeps the list when there is no night left for it", () => {
    const late = say(plan({ expected: [] }), { late: true });
    expect(late).toMatchObject({ title: "2 targets", tone: "plain", more: [] });
    expect(late.line).toMatch(/^It's too close to dawn to begin\./);
  });

  it("leaves it to whoever starts what to do without on a disk that is too small", () => {
    const full = plan({ disk: { need_bytes: 92e9, free_bytes: 60e9 } });
    expect(say(full, { keeps: true })).toMatchObject({
      tone: "warn",
      line: "Every photo would take 92\u00a0GB and the disk has 60\u00a0GB left.",
      main: { label: "Start anyway" },
      mild: true,
      more: [{ deed: "night.trim" }],
    });
    // The pictures alone are as little as can be kept.
    expect(say(full)).toMatchObject({ tone: "warn", main: { label: "Start anyway" }, mild: true, more: [] });
    expect(say(full, { keeps: true, sunset: T }).main).toBeUndefined();
  });

  it("wants the camera focused first, and lets someone who knows better go on", () => {
    const soft = say(plan(), { sharp: false });
    expect(soft).toMatchObject({ tone: "warn", main: { deed: "focus.start", label: "Focus first" } });
    expect(soft.more.map((m) => m.label)).toEqual(["Start anyway"]);
    // By day there is nothing to start, so nothing to focus for either.
    expect(say(plan(), { sharp: false, sunset: T })).toMatchObject({ tone: "plain", more: [] });
  });

  it("can be taken up on another phone as it stands", () => {
    const made = plan({
      items: [
        item("M81", { until_set: true }),
        item("M42", { subs: 200 }),
        item("M35", { duration_s: H, keep_subs: false }),
      ] as unknown as PlanView["items"],
    });
    expect(listOf(made)).toEqual([
      { id: "M81", own: null, keep: true },
      { id: "M42", own: 2 * H, subs: 200, keep: true },
      { id: "M35", own: H, keep: false },
    ]);
  });

  it("goes further where something of it can still be had tonight, or has had its time and no picture", () => {
    expect(goesFurther(plan())).toBe(true);
    // Of what is too low until dawn the console expects nothing.
    expect(goesFurther(plan({ expected: [] }))).toBe(false);
    const done = (more: object) => plan({ expected: [], items: [{ ...plan().items[1]!, done: true, ...more }] });
    expect(goesFurther(done({ saved_runs: ["runs/2026-12-23-M42"] }))).toBe(false);
    expect(goesFurther(done({ saved_runs: [] }))).toBe(true);
  });

  it("calls a framed target by its name, and keeps where it lies", () => {
    const framed = "M42 6.2' W 2.1' N";
    const made = (...names: string[]) =>
      plan({
        items: names.map((name) => item(name, { duration_s: 2 * H })) as unknown as PlanView["items"],
        expected: names.map((_, i) => ({
          item: i,
          start: T + i * 2 * H,
          stacking_from: 0,
          end: T + (i + 1) * 2 * H,
          until: "share",
        })) as PlanView["expected"],
      });
    expect(listOf(made(framed, "M81"))).toMatchObject([{ id: "M42", as: framed }, { id: "M81" }]);
    expect(nameOf(made(framed), 0)).toBe("M42");
    expect(say(made(framed)).title).toMatch(/^M42, until/);
    // It goes back as it came. How it was framed on this phone tonight comes before that, and in the middle again too.
    const back = (placed?: string) =>
      asking(expected(made(framed, "M81")), true, (id) => (id === "M42" ? (placed ?? null) : null)).map(
        (i) => i.target,
      );
    expect(back()).toEqual([framed, "M81"]);
    expect(back("M42 12' E")).toEqual(["M42 12' E", "M81"]);
    expect(back("M42")).toEqual(["M42", "M81"]);
    // Framed in two ways it is two targets, and each keeps its place.
    const twice = expected(made(framed, "M42"));
    expect(new Set(twice.map((t) => t.id)).size).toBe(2);
    expect(twice.map(targetOf)).toEqual(["M42", "M42"]);
    expect(asking(twice, true).map((i) => i.target)).toEqual([framed, "M42"]);
    // A bare spot has no name to go by, so it is told where that is. It is still that one.
    const bare = expected(made("05h34m36.0s -05d18m28s"));
    expect(say(made("05h34m36.0s -05d18m28s")).title).toMatch(/^05h\u00a035m, −5°\u00a018′, until/);
    expect(asking(bare, true)[0]!.target).toBe("05h34m36.0s -05d18m28s");
  });

  /** Two targets and between them a mosaic of two pieces, the way the console has it. */
  const request = { target: "IC 1805", keep_subs: true, duration_s: H, mosaic: { columns: 2, rows: 1 } };
  const tiled = (more: Partial<PlanView> = {}) =>
    plan({
      items: [
        item("M42"),
        item("02h 34m +61°", { panel: { mosaic: 0, number: 1 }, duration_s: H }),
        item("02h 31m +61°", { panel: { mosaic: 0, number: 2 }, duration_s: H }),
        item("M81"),
      ] as unknown as PlanView["items"],
      mosaics: [
        { name: "IC 1805", columns: 2, rows: 1, step_arcmin: 19, panels: [1, 2], request },
      ] as PlanView["mosaics"],
      expected: [],
      ...more,
    });

  /** IC 1805 on its own grid, ended, with what each of the two panels has had. */
  const onItsGrid = (first: object, second: object) => {
    const grid = { angle_deg: 40, step_arcmin: [30, 20], fixed: true };
    const share = { duration_s: 1800 };
    return tiled({
      state: "ended",
      ended: { at: T, reason: "done" },
      items: [
        item("02h 34m +61°", { panel: { mosaic: 0, number: 1 }, ...share, ...first }),
        item("02h 31m +61°", { panel: { mosaic: 0, number: 2 }, ...share, ...second }),
      ] as unknown as PlanView["items"],
      mosaics: [
        { name: "IC 1805", columns: 2, rows: 1, grid, panels: [0, 1], request: { ...request, ...share } },
      ] as PlanView["mosaics"],
    } as Partial<PlanView>);
  };

  // The console gives no window of one that is done (FR-018), so that is no sign the camera has been turned.
  it("offers a finished mosaic on its grid again as one that can be photographed", () => {
    const done = { stacked_s: 1800, done: true, nights_had: 1, left_s: 0, saved_runs: ["runs/2026-12-23-IC-1805"] };
    const [again] = lastList(onItsGrid(done, done), T + 24 * H)!.list;
    expect(again!.grid!.nights).toBe(2);
    expect(hoursOf(again!.grid, [[T + 24 * H, T + 30 * H]], true)).toEqual([T + 24 * H, T + 30 * H]);
  });

  // The console says the nights to a hundredth, this one's part included (FR-020, FR-021).
  it("takes panels that had as many nights before this one by number, however this one is rounded", () => {
    const [{ want }] = wholes(onItsGrid({ nights_had: 1.67, left_s: 600 }, { nights_had: 1, left_s: 1800 })) as [
      ReturnType<typeof wholes>[number],
    ];
    expect(inOrder(want.grid!)).toEqual([1, 2]);
  });

  it("calls a piece of a mosaic by the mosaic's name", () => {
    const running = tiled({ state: "running", current: { item: 2 } } as Partial<PlanView>);
    expect(nameOf(running, 2)).toBe("IC 1805, panel 2 of 2");
    expect(nameOf(running, 3)).toBe("M81");
  });

  it("counts a mosaic as one, however many pieces it has", () => {
    expect(expected(tiled()).map((t) => t.id)).toEqual(["M42", "IC 1805 mosaic", "M81"]);
    expect(expected(tiled())[1]).toMatchObject({ start: null });
    const one = tiled({
      items: tiled().items.slice(1, 3),
      mosaics: [{ ...tiled().mosaics![0]!, panels: [0, 1] }],
      expected: [1, 0].map((i, k) => ({
        item: i,
        start: T + k * H,
        stacking_from: 0,
        end: T + (k + 1) * H,
        until: "share",
      })),
    } as Partial<PlanView>);
    expect(say(one)).toMatchObject({
      title: expect.stringMatching(/^IC 1805 mosaic, until/),
      line: "Then the telescope puts itself away.",
    });
  });

  it("sends a mosaic back whole, never piece by piece", () => {
    const sent = asking(expected(tiled()), true);
    expect(sent.map((i) => i.target)).toEqual(["M42", "IC 1805", "M81"]);
    expect(sent[1]).toMatchObject(request);
    // Unless every photo of the whole list is given up: then it has no word of its own on it either.
    const bare = expected(tiled()).map(({ keep: _, ...t }) => t);
    expect(asking(bare, false)[1]).toMatchObject({ ...request, keep_subs: false });
  });
});

describe("while targets are being picked", () => {
  it("counts them, and has nothing to press before the first", () => {
    expect(addView([]).title).toBe("Pick tonight's targets");
    expect(addView([]).main).toBeUndefined();
    expect(addView(["M42"])).toMatchObject({ title: "M42, and what else?", main: { label: "Plan 1 target" } });
    expect(addView(["M42", "M81"])).toMatchObject({ title: "2 targets tonight", main: { label: "Plan 2 targets" } });
  });

  it("names a few and counts the others", () => {
    expect(few(["M42"])).toBe("M42");
    expect(few(["M42", "M81"])).toBe("M42, M81");
    expect(few(["M42", "M81", "M35", "M1"])).toBe("M42, M81 and 2 more");
  });
});

describe("the list while it runs", () => {
  const at = (h: number) => new Date(2026, 11, 22, 18 + h).getTime() / 1000;
  const run = (more: Partial<PlanView> = {}) =>
    ({
      state: "running",
      current: { item: 1 },
      items: [
        { name: "M1", stacked_s: 0, stacked_subs: 0, runs: 0, done: false },
        { name: "M42", stacked_s: 40 * 60, stacked_subs: 190, runs: 1, done: false },
        {
          name: "M31",
          stacked_s: 2 * H,
          stacked_subs: 570,
          runs: 1,
          saved_runs: ["2026-12-22T18-04-00Z-M31"],
          done: true,
        },
        { name: "M33", stacked_s: 0, stacked_subs: 0, runs: 0, done: false },
      ],
      expected: [
        { item: 1, start: at(2), end: at(4), until: "share" },
        { item: 0, start: at(4), end: at(7), until: "share" },
      ],
      ...more,
    }) as unknown as PlanView;

  it("has what is done first, then what is on, then what comes", () => {
    expect(tonightsRows(run()).map((p) => `${p.name}: ${p.words} (${p.state})`)).toEqual([
      "M31: 2 h, 570 photos (done)",
      "M42: Until 10:00\u00a0PM (now)",
      "M1: 10:00\u00a0PM to 1:00\u00a0AM (ahead)",
      "M33: No time left (ahead)",
    ]);
  });

  it("has a target under its own name, however it was framed", () => {
    const { items } = run();
    const rows = tonightsRows(run({ items: items.map((i) => (i.name === "M42" ? { ...i, name: "M42 30' E" } : i)) }));
    expect(rows[1]).toMatchObject({ name: "M42", of: "M42", state: "now" });
  });
});
