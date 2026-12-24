// The night the page works out, against the console's own rule. The console chooses again after every photograph, and
// so after every panel: what the page says of a list has to be what the telescope then does with it.
import { describe, expect, it } from "vitest";
import { GOING_S, LEAST_S, numbers, partOf, type Grid } from "./mosaic";
import { asking, share, type Turn, type Want } from "./several";

const [MIN, H] = [60, 3600];
const T = 1_797_990_000;
const DAWN = T + 10.5 * H;

/** One photograph of the console's list: whose it is, what it is to get, and what it has. */
interface Item {
  of: number;
  share: number;
  got: number;
  from: number;
  until: number;
}
const done = (i: Item) => i.share - i.got < Math.min(LEAST_S, i.share / 2);

/** The console's rule (rule.rs): of those that are up, the one that sinks first, until its time or the night is up. */
function played(items: Item[], now: number) {
  const runs: { of: number; start: number; end: number }[] = [];
  const last = (i: Item) => Math.min(i.until, DAWN);
  const fits = (i: Item, at: number) => !done(i) && last(i) - at - GOING_S >= Math.min(LEAST_S, i.share - i.got);
  for (let t = now; ;) {
    const up = items.filter((i) => i.from <= t && fits(i, t));
    if (up.length === 0) {
      const rises = items.filter((i) => i.from > t && fits(i, i.from)).map((i) => i.from);
      if (rises.length === 0) return runs;
      t = Math.min(...rises);
      continue;
    }
    const i = up.reduce((a, b) => (last(b) < last(a) ? b : a));
    const end = Math.min(t + GOING_S + (i.share - i.got), last(i));
    i.got += end - t - GOING_S;
    runs.push({ of: i.of, start: t, end });
    t = end;
  }
}

/** What the console makes of the list it is given. One it goes on with is as another night has left it. */
function itemsOf(turns: Turn[], wants: Want[]): Item[] {
  const asked = asking(turns, true);
  return turns.flatMap((turn, of) => {
    const { from, until, goesOn } = wants.find((w) => w.id === turn.id)!;
    const { duration_s: all = Infinity, mosaic } = asked[of] as { duration_s?: number; mosaic?: Partial<Grid> };
    const item = (share: number, got = 0): Item => ({ of, from, until, share, got });
    if (mosaic == null) return [item(all)];
    const { columns, rows, half, stars_only, leave_out } = mosaic as { columns: number; rows: number } & Record<
      "half" | "stars_only" | "leave_out",
      number[] | undefined
    >;
    // The west sets first.
    const order = numbers({ columns, rows }).sort((a, b) => ((b - 1) % columns) - ((a - 1) % columns) || b - a);
    if (goesOn)
      return order
        .map((i) => item(partOf(turn.grid!.less[i], turn.each!), turn.had?.[i]))
        .filter(({ share }) => share > 0);
    return order
      .filter((i) => !leave_out?.includes(i))
      .map((i) => item(half?.includes(i) ? all / 2 : stars_only?.includes(i) ? Math.max(LEAST_S, all / 4) : all));
  });
}

/** What the telescope does with a list, for each of its targets in the page's order. */
function truly(turns: Turn[], wants: Want[], now: number) {
  const items = itemsOf(turns, wants);
  const runs = played(items, now);
  return turns.map(({ id, grid }, of) => {
    const mine = runs.filter((r) => r.of === of);
    const all = mine.reduce((sum, r) => sum + r.end - r.start, 0);
    return {
      id,
      start: mine[0]?.start ?? null,
      end: mine.at(-1)?.end ?? null,
      seconds: mine.length > 0 ? all - GOING_S : 0,
      ...(grid != null && { fit: items.filter((i) => i.of === of && done(i)).length }),
    };
  });
}
const said = (turns: Turn[]) =>
  turns.map(({ id, start, end, seconds, grid, fit }) => ({ id, start, end, seconds, ...(grid != null && { fit }) }));
const minutes = (all: ReturnType<typeof said>) =>
  all.map((t) => ({
    ...t,
    start: t.start && Math.round((t.start - T) / MIN),
    end: t.end && Math.round((t.end - T) / MIN),
    seconds: Math.round(t.seconds / MIN),
  }));

/** Lists of all kinds, and the same ones every time. */
function lists(seed: number, goesOn: boolean) {
  const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const pick = <X>(of: X[]) => of[Math.floor(chance() * of.length)]!;
  return (k: number): { now: number; wants: Want[] } => {
    let room = 20;
    const wants = Array.from({ length: 1 + Math.floor(chance() * 4) }, (_, i): Want => {
      const from = T + (chance() < 0.5 ? 0 : Math.round(chance() * 8 * H));
      const until = chance() < 0.4 ? DAWN : Math.min(DAWN, from + Math.round((0.2 + chance() * 9) * H));
      const at = { id: `${k}-${i}`, from, until, ...(goesOn && { goesOn }) };
      const [columns, rows] = [1 + Math.floor(chance() * 4), 1 + Math.floor(chance() * 4)];
      if (chance() < 0.5 || columns * rows < 2 || columns * rows > room - 3) {
        const own = goesOn || chance() < 0.25 ? pick([null, 30 * MIN, H, 2.5 * H, 6 * H]) : undefined;
        return { ...at, ...(own !== undefined && { own }) };
      }
      room -= columns * rows;
      const less: Grid["less"] = {};
      for (const n of numbers({ columns, rows }).slice(1))
        if (chance() < 0.1) less[n] = pick(["half", "stars", "out", "done"] as const);
      const grid: Grid = { around: at.id, columns, rows, less, step: 19 };
      const own = goesOn || chance() < 0.4 ? pick([10, 15, 20, 25, 30, 40, 60, 90]) * MIN : undefined;
      if (own == null) return { ...at, grid };
      const had: Record<number, number> = {};
      for (const n of numbers(grid)) {
        const all = partOf(less[n], own);
        const some = Math.round(chance() * (all - Math.min(LEAST_S, all / 2)));
        if (some > MIN && chance() < 0.3) had[n] = some;
      }
      return { ...at, grid, own, ...(Object.keys(had).length > 0 && { had }) };
    });
    return { now: T + (chance() < 0.5 ? 0 : Math.round(chance() * 6 * H)), wants };
  };
}

describe("a night worked out by the page", () => {
  it.each([
    ["made anew", false],
    ["gone on with from another night", true],
  ])("is what the console then does with a list that is %s", (_, goesOn) => {
    const list = lists(7, goesOn);
    for (let k = 0; k < 400; k += 1) {
      const { now, wants } = list(k);
      const turns = share(wants, now);
      expect(minutes(said(turns)), JSON.stringify({ now, wants })).toEqual(minutes(truly(turns, wants, now)));
    }
  });

  /** A winter's evening: hours after 5:25 PM. */
  const mosaic = (around: string, columns: number, rows: number, from: number, until: number): Want => ({
    id: `${around} mosaic`,
    grid: { around, columns, rows, less: {}, step: 19 },
    from: T + from * H,
    until: T + until * H,
  });
  const single = (id: string, from: number, until: number): Want => ({ id, from: T + from * H, until: T + until * H });
  const of = (turns: Turn[], id: string) => turns.find((t) => t.id === id)!;

  it("lets no single target take the night from a mosaic", () => {
    // M42 comes up in the middle of it and sets first. Asked for until then, it would have the console to itself.
    for (const at of [0, 1.6]) {
      const wants = [mosaic("IC 1805", 4, 4, 0, 10.5), single("M42", 2.1, 10)];
      const turns = share(wants, T + at * H);
      expect(of(turns, "IC 1805 mosaic").fit).toBe(16);
      expect(of(turns, "M42").seconds).toBeGreaterThan(2.5 * H);
      expect(truly(turns, wants, T + at * H)[turns.findIndex((t) => t.grid != null)]!.fit).toBe(16);
    }
  });

  it("gives the hours before two that rise late to the mosaic that comes first", () => {
    const late = [single("M51", 7.5, 10.5), single("M101", 7.7, 10.5)];
    const turns = share([mosaic("M31", 4, 4, 0, 8), ...late], T);
    const { fit, each, end } = of(turns, "M31 mosaic");
    expect(fit).toBe(16);
    // It was five minutes each once, and nothing after that for five hours.
    expect(each).toBeGreaterThanOrEqual(20 * MIN);
    expect(end).toBeGreaterThan(T + 6 * H);
    expect(of(turns, "M51").start).toBe(T + 7.5 * H);
  });

  it("leaves half an hour for another target late in the night, whichever of the two was put on the list first", () => {
    const [m101, m51] = [mosaic("M101", 3, 3, 5, 10.5), single("M51", 5, 10.5)];
    const at = T + 9.2 * H;
    for (const wants of [
      [m101, m51],
      [m51, m101],
    ]) {
      const turns = share(wants, at);
      expect(of(turns, "M51").seconds).toBeGreaterThanOrEqual(25 * MIN);
      expect(of(turns, "M101 mosaic").fit).toBeGreaterThan(3);
    }
  });

  it("has a mosaic's panels as long as they can be without the last one being cut short", () => {
    for (const at of [0, 1.5, 3.4, 6]) {
      const { seconds, asked, end } = share([mosaic("M81", 1, 2, 0, 10.5)], T + at * H)[0]!;
      expect(seconds).toBe(asked);
      expect((T + 10.5 * H - end!) / 2).toBeLessThan(5 * MIN);
    }
    // Also where another one had so little time that each of them got the least there is.
    const turns = share([mosaic("M27", 2, 3, 0, 0.46), mosaic("M81", 1, 4, 6.23, 10.5)], T);
    expect(of(turns, "M81 mosaic").each).toBe(H);
  });

  it("leaves nothing empty before a mosaic that comes up late", () => {
    const turns = share([mosaic("M51", 1, 3, 7.56, 8.5), single("M81", 0, 10.5)], T);
    expect(of(turns, "M51 mosaic").fit).toBe(3);
    expect(of(turns, "M81").end).toBeGreaterThanOrEqual(T + 7.5 * H);
  });

  it("isn't shared out by one that sinks before it could be begun", () => {
    const rest = [mosaic("M31", 3, 1, 0, 6.5), single("M81", 0, 10.5)];
    const [with_, without] = [[...rest, single("M27", 0, 3.4)], rest].map((wants) => share(wants, T + 3.3 * H));
    expect(of(with_!, "M27").start).toBeNull();
    expect(of(with_!, "M31 mosaic")).toEqual(of(without!, "M31 mosaic"));
  });

  it("makes no panel longer at the cost of another target's time", () => {
    // A panel of a small mosaic that sinks first.
    const two = share([mosaic("M51", 2, 2, 4.75, 10.5), mosaic("M42", 2, 1, 5.21, 7.74)], T);
    expect(two.map((t) => t.fit)).toEqual([4, 2]);
    // Half an hour of a single one, and the few minutes that are all there is of another.
    const late = share([mosaic("M31", 4, 2, 1.07, 10.5), single("M27", 2.3, 4.27)], T);
    expect(of(late, "M27").seconds).toBeGreaterThan(100 * MIN);
    const large = mosaic("M31", 3, 4, 0, 8.4);
    large.grid!.less = { 3: "half", 4: "half", 6: "half", 8: "half" };
    expect(of(share([large, single("M57", 0.34, 0.69)], T), "M57").start).not.toBeNull();
  });

  it("goes on with a panel that needs less than the next in line, where there is no time for that one", () => {
    const begun = { ...mosaic("M42", 2, 1, 0, 2), own: 20 * MIN, had: { 1: 2 * MIN }, goesOn: true };
    begun.grid!.less = { 1: "stars" };
    const at = begun.until - GOING_S - 4 * MIN;
    const turns = share([begun], at);
    expect(turns).toMatchObject([{ fit: 1, start: at, seconds: 3 * MIN }]);
    expect(said(turns)).toEqual(truly(turns, [begun], at));
  });
});
