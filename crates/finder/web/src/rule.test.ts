// The night the page works out, against the console's own rule. The console chooses again after every photograph, and
// so after every panel: what the page says of a list has to be what the telescope then does with it.
import { describe, expect, it } from "vitest";
import type { PlanItem, PlanMosaic, PlanView } from "./api";
import { GOING_S, LEAST_S, numbers, partOf, type Grid } from "./mosaic";
import { asking, hoursOf, listOf, share, type Turn, type Want } from "./several";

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

// 101: a mosaic with no typed step the console plans its night around (rule.rs: FR-015 and FR-016).

type Span = [from: number, to: number];

/** One item of such a list, and what the console knows of it where it is a panel of such a mosaic. */
interface Photo {
  of: number;
  share: number;
  got: number;
  spans: Span[];
  panel?: { mosaic: number; fixed: boolean; nights: number };
}

const rest = (i: Photo) => i.share - i.got;
const over = (i: Photo) => rest(i) < Math.min(LEAST_S, i.share / 2);
const stretch = (i: Photo, at: number, set: number) =>
  !over(i) && Math.min(set, DAWN) - at - GOING_S >= Math.min(LEAST_S, rest(i));

/** What is kept for the mosaics from `at` on: the last part of the times of each that sinks first. */
function kept(items: Photo[], at: number) {
  const mosaics = new Map<number, { need: number; least: number; times: Span[] }>();
  for (const i of items) {
    if (i.panel == null || over(i)) continue;
    const m = mosaics.get(i.panel.mosaic) ?? { need: 0, least: Infinity, times: [] };
    mosaics.set(i.panel.mosaic, m);
    m.need += GOING_S + 60 + rest(i);
    m.least = Math.min(m.least, GOING_S + Math.min(LEAST_S, rest(i)));
    for (const [rise, set] of i.spans) {
      const [from, to] = [Math.max(rise, at), Math.min(set, DAWN)];
      if (stretch(i, from, to)) m.times.push([from, to]);
    }
  }
  const joined = (times: Span[]) =>
    [...times]
      .sort((a, b) => a[0] - b[0])
      .reduce<Span[]>((all, [from, to]) => {
        const last = all.at(-1);
        if (last != null && from <= last[1]) last[1] = Math.max(last[1], to);
        else all.push([from, to]);
        return all;
      }, []);
  const end = (times: Span[]) => times.at(-1)?.[1] ?? DAWN + 1;
  const found: [mosaic: number, from: number, to: number][] = [];
  const all = [...mosaics].sort(([a], [b]) => a - b).map(([at, m]) => ({ ...m, at, times: joined(m.times) }));
  for (const { at: mosaic, need: all_, least, times } of all.sort((a, b) => end(a.times) - end(b.times))) {
    let need = all_;
    const free = found.reduce<Span[]>(
      (free, [, a, b]) =>
        free
          .flatMap(([from, to]): Span[] => [
            [from, Math.min(to, a)],
            [Math.max(from, b), to],
          ])
          .filter(([from, to]) => from < to),
      times,
    );
    for (const [from, to] of free.reverse()) {
      if (need < 1) break;
      const start = Math.max(from, to - Math.max(need, least));
      need -= to - start;
      found.push([mosaic, start, to]);
    }
  }
  return found;
}

/** What the order has at `at`: an item to start, a time to wait for, or nothing. */
function ordered(items: Photo[], at: number, underWay?: number): { start: number } | { wait: number } | undefined {
  const held = kept(items, at);
  const until = (i: number, t: number) =>
    items[i]!.panel != null
      ? Infinity
      : Math.min(...held.filter(([, , to]) => t < to).map(([, from]) => Math.max(from, t)));
  const up = items.flatMap((item, i): [i: number, set: number][] => {
    const sets = item.spans.filter(([rise, set]) => rise <= at && at < set).map(([, set]) => set);
    const able = i === underWay ? sets : sets.filter((set) => stretch(item, at, Math.min(set, until(i, at))));
    return able.length > 0 ? [[i, Math.min(DAWN, ...able)]] : [];
  });
  const key = ([i, set]: [number, number]) => {
    const mosaic = items[i]!.panel?.mosaic;
    const mine = up.filter(([j]) => mosaic != null && items[j]!.panel?.mosaic === mosaic);
    const nights = Math.round((items[i]!.panel?.nights ?? 0) * 100);
    return [mine.length > 0 ? Math.min(...mine.map(([, s]) => s)) : set, mine[0]?.[0] ?? i, nights, i];
  };
  const first = (a: number[], b: number[]) => a.map((v, i) => v - b[i]!).find((d) => d !== 0) ?? 0;
  const best = [...up].sort((a, b) => first(key(a), key(b)))[0];
  if (best != null) return { start: best[0] };
  const ends = held.map(([, , to]) => to);
  const whens = items.flatMap((item, i) =>
    item.spans.flatMap(([rise, set]) =>
      [rise, ...ends.filter((end) => rise < end)].filter((t) => t > at && stretch(item, t, Math.min(set, until(i, t)))),
    ),
  );
  return whens.length > 0 ? { wait: Math.min(...whens) } : undefined;
}

/** When the run of `i` that starts at `at` has to make room: for another mosaic's hours, or for what is kept. */
function room(items: Photo[], i: number, at: number): number {
  const mosaic = items[i]!.panel?.mosaic;
  const takes = (t: number) => {
    const then = items.map((o, j) => (j === i ? { ...o, got: o.got + Math.max(0, t - at - GOING_S) } : o));
    if (over(then[i]!)) return false;
    const next = ordered(then, t, i);
    if (next == null || !("start" in next) || next.start === i) return false;
    return mosaic == null || then[next.start]!.panel?.mosaic !== mosaic;
  };
  const hours = items
    .filter((o) => o.panel?.fixed && o.panel.mosaic !== mosaic)
    .flatMap((o) => o.spans.filter(([rise, set]) => stretch(o, rise, set)).map(([rise]) => rise))
    .filter((rise) => rise > at && rise < DAWN)
    .sort((a, b) => a - b)
    .find(takes);
  const mine = items[i]!.panel == null ? kept(items, at).map(([, from]) => from) : [];
  return Math.min(hours ?? Infinity, ...mine);
}

/** The night the console expects of such a list, and what each of its items has at the end of it. */
function forecast(list: Photo[], now: number) {
  const items = list.map((i) => ({ ...i }));
  const runs: { of: number; start: number; end: number; broken: boolean }[] = [];
  let then: number | undefined;
  for (let t = now; runs.length < 1000;) {
    // After a panel of a mosaic that is not fixed its next one goes next.
    const only = then;
    then = undefined;
    const own =
      only != null
        ? ordered(
            items.map((o) => (o.panel?.mosaic === only ? o : { ...o, spans: [] })),
            t,
          )
        : undefined;
    const next = own != null && "start" in own ? own : ordered(items, t);
    if (next == null) break;
    if ("wait" in next) {
      t = next.wait;
      continue;
    }
    const item = items[next.start]!;
    const cut = room(items, next.start, t);
    const sets = item.spans.filter(([rise, set]) => rise <= t && t < set && stretch(item, t, set));
    const set = Math.min(cut, ...sets.map(([, set]) => set));
    const end = Math.min(t + GOING_S + rest(item), set, DAWN);
    item.got += Math.max(0, end - t - GOING_S);
    runs.push({ of: item.of, start: t, end, broken: cut === end });
    if (cut !== end) then = item.panel != null && !item.panel.fixed ? item.panel.mosaic : undefined;
    t = end;
  }
  return { runs, items };
}

/** The longest of the times a target is high enough, which is the one a mosaic still to be laid is laid for. */
const longestOf = (ups: Span[]) => [...ups].sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0]!;

/** What the telescope does with such a list, for each of its targets in the page's order. */
function planned(turns: Turn[], wants: Want[], ups: Record<string, Span[]>, now: number) {
  const asked = asking(turns, true);
  let mosaics = 0;
  const list = turns.flatMap((turn, of): Photo[] => {
    const { grid, goesOn } = wants.find((w) => w.id === turn.id)!;
    const { duration_s: all = Infinity, mosaic } = asked[of] as { duration_s?: number; mosaic?: Partial<Grid> };
    if (mosaic == null) return [{ of, share: all, got: 0, spans: ups[turn.id]! }];
    const { columns, rows, half, stars_only, leave_out } = mosaic as { columns: number; rows: number } & Record<
      "half" | "stars_only" | "leave_out",
      number[] | undefined
    >;
    const laid = grid!.laid;
    const window = laid?.window ?? [0, DAWN];
    const up = laid != null && !laid.fixed ? longestOf(ups[turn.id]!) : ups[turn.id]![0]!;
    const spans: Span[] = [[Math.max(up[0], window[0]), Math.min(up[1], window[1])]];
    const at = mosaics;
    mosaics += 1;
    const order = numbers({ columns, rows });
    // With a typed step the west sets first.
    if (grid!.step) order.sort((a, b) => ((b - 1) % columns) - ((a - 1) % columns) || b - a);
    const panel = (i: number): Photo => {
      const given = half?.includes(i) ? all / 2 : stars_only?.includes(i) ? Math.max(LEAST_S, all / 4) : all;
      // What another night left the console keeps: of a grid in every list, of a step in one it goes on with.
      const whole = goesOn || !grid!.step ? partOf(turn.grid!.less[i], turn.each!) : given;
      return {
        of,
        share: whole,
        got: goesOn || !grid!.step ? (turn.had?.[i] ?? 0) : 0,
        spans,
        ...(laid != null && { panel: { mosaic: at, fixed: laid.fixed, nights: grid!.before?.[i] ?? 0 } }),
      };
    };
    // A finished panel is on the console's list only where a step is typed and the list is made anew, and left out
    // of that one by the request. On a grid it has count of it, and never starts it again.
    const gone = (i: number) => (goesOn || !grid!.step) && turn.grid!.less[i] === "done";
    return order.filter((i) => !leave_out?.includes(i) && !gone(i)).map(panel);
  });
  const { runs, items } = forecast(list, now);
  return turns.map(({ id, grid }, of) => {
    const mine = runs.filter((r) => r.of === of);
    return {
      id,
      start: mine[0]?.start ?? null,
      end: mine.at(-1)?.end ?? null,
      broken: mine.some((r) => r.broken),
      ...(grid != null && { fit: items.filter((i) => i.of === of && over(i)).length }),
    };
  });
}

/** What the page says of the same. */
const told = (turns: Turn[]) =>
  turns.map(({ id, start, end, broken = false, grid, fit }) => ({
    id,
    start,
    end,
    broken,
    ...(grid != null && { fit }),
  }));
const inMinutes = (all: ReturnType<typeof told>) =>
  all.map((t) => ({
    ...t,
    start: t.start && Math.round((t.start - T) / MIN),
    end: t.end && Math.round((t.end - T) / MIN),
  }));

/** A want whose times are the ones the page takes from those its object is up. */
function wanted(want: Omit<Want, "from" | "until">, ups: Span[]): Want {
  const [from, until] = hoursOf(want.grid, ups) ?? [DAWN, DAWN];
  return { ...want, from, until };
}

/** Lists with mosaics of every kind beside other targets, and the same ones every time. */
function laidLists(seed: number, goesOn: boolean) {
  const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const pick = <X>(of: X[]) => of[Math.floor(chance() * of.length)]!;
  return (k: number) => {
    let places = 20;
    const now = T + (chance() < 0.5 ? 0 : Math.round(chance() * 6 * H));
    const ups: Record<string, Span[]> = {};
    const wants = Array.from({ length: 2 + Math.floor(chance() * 3) }, (_, i): Want => {
      const id = `${k}-${i}`;
      const from = T + (chance() < 0.5 ? 0 : Math.round(chance() * 8 * H));
      const until = chance() < 0.4 ? DAWN : Math.min(DAWN, from + Math.round((0.2 + chance() * 9) * H));
      const [columns, rows] = [1 + Math.floor(chance() * 3), 1 + Math.floor(chance() * 3)];
      const kind = pick(["single", "pending", "pending", "fixed", "fixed", "typed"] as const);
      ups[id] = [[from, until]];
      if (kind === "single" || columns * rows < 2 || columns * rows > places - 3) {
        const own = goesOn || chance() < 0.25 ? pick([null, 30 * MIN, H, 2.5 * H, 6 * H]) : undefined;
        return wanted({ id, ...(own !== undefined && { own }), ...(goesOn && { goesOn }) }, ups[id]);
      }
      places -= columns * rows;
      const less: Grid["less"] = {};
      for (const n of numbers({ columns, rows }).slice(1))
        if (chance() < 0.1) less[n] = pick(["half", "stars", "out", "done"] as const);
      const grid: Grid = { around: id, columns, rows, less, step: kind === "typed" ? 19 : 0 };
      if (kind !== "typed") grid.laid = { angle: 40, step: [20, 20], fixed: kind === "fixed" };
      if (kind === "fixed") {
        const opens = now + Math.round((chance() - 0.5) * 6 * H);
        grid.laid!.window = [opens, opens + Math.round((0.5 + chance() * 7) * H)];
        grid.before = Object.fromEntries(numbers(grid).map((n) => [n, pick([0, 0, 0.5, 1, 1.25])]));
      }
      // Up twice: in the evening and again towards morning.
      if (kind === "pending" && until - from > 3 * H && chance() < 0.5) {
        const sets = from + Math.round((until - from) * (0.1 + 0.6 * chance()));
        ups[id] = [
          [from, sets],
          [sets + Math.round((0.2 + chance()) * H), until],
        ];
      }
      const own = goesOn || chance() < 0.4 ? pick([10, 15, 20, 25, 30, 40, 60, 90]) * MIN : undefined;
      const had: Record<number, number> = {};
      // Nothing of a mosaic that is not fixed yet has been photographed.
      if (own != null && kind !== "pending")
        for (const n of numbers(grid)) {
          const all = partOf(less[n], own);
          const some = Math.round(chance() * (all - Math.min(LEAST_S, all / 2)));
          if (some > MIN && chance() < 0.3) had[n] = some;
        }
      const more = {
        ...(own != null && { own }),
        ...(Object.keys(had).length > 0 && { had }),
        ...(goesOn && { goesOn }),
      };
      return wanted({ id, grid, ...more }, ups[id]);
    });
    return { now, wants, ups };
  };
}

describe("a night with mosaics that the console plans around", () => {
  it.each([
    ["made anew", 11, false],
    ["gone on with from another night", 11, true],
    // Among these, two mosaics end together: the console keeps the time of the first on its list first.
    ["gone on with, two of its mosaics ending together", 15_838, true],
  ])("is what the console then does with a list that is %s", (_, seed, goesOn) => {
    const list = laidLists(seed, goesOn);
    const seen = { broken: 0, twice: 0, fixed: 0 };
    for (let k = 0; k < 400; k += 1) {
      const { now, wants, ups } = list(k);
      const turns = share(wants, now);
      const said_ = inMinutes(told(turns));
      expect(said_, JSON.stringify({ now, wants, ups })).toEqual(inMinutes(planned(turns, wants, ups, now)));
      if (said_.some((t) => t.broken)) seen.broken += 1;
      if (Object.values(ups).some((u) => u.length > 1)) seen.twice += 1;
      if (wants.some((w) => w.grid?.laid?.fixed)) seen.fixed += 1;
    }
    // The lists are no use unless these things happen in them.
    expect(Math.min(seen.broken, seen.twice, seen.fixed)).toBeGreaterThan(20);
  });

  const laid = (id: string, columns: number, rows: number): Grid => ({
    around: id,
    columns,
    rows,
    less: {},
    step: 0,
    laid: { angle: 40, step: [20, 20], fixed: false },
  });

  it("keeps the last of a mosaic's time for it, and a single target goes on afterwards", () => {
    const wants = [
      wanted({ id: "M51", own: null }, [[T, DAWN]]),
      wanted({ id: "M42 mosaic", grid: laid("M42", 2, 1), own: 30 * MIN }, [[T + 2 * H, T + 4 * H]]),
    ];
    const [m51, m42] = [share(wants, T).find((t) => t.id === "M51")!, share(wants, T)[1]!];
    // Two panels of half an hour, and five minutes more for each, at the end of M42's time.
    expect(m42).toMatchObject({ id: "M42 mosaic", start: T + 4 * H - 2 * (30 * MIN + 5 * MIN), fit: 2 });
    expect(m51).toMatchObject({ start: T, end: DAWN, broken: true });
  });

  it("lays one whose object is up twice for the longest of its times", () => {
    const grid = laid("M81", 2, 1);
    const ups: Span[] = [
      [T, T + 2 * H],
      [T + 5 * H, DAWN],
    ];
    const [turn] = share([wanted({ id: "M81 mosaic", grid, own: H }, ups)], T);
    expect(turn).toMatchObject({ start: T + 5 * H, fit: 2 });
  });
});

// 101 US10: mosaics over more than one night. Here the console's list is made first, and the page has it only as the
// console says it: of each panel the nights it had, and what it still gets.

const hundredth = (v: number) => Math.round(v * 100) / 100;
/** The name of a run that began then. */
const runAt = (t: number) => `${new Date(t * 1000).toISOString().slice(0, 19).replace(/:/g, "-")}Z-run`;

/**
 * Lists with mosaics over one to three nights, some begun on an earlier night, and the same ones every time. `panels`:
 * what the console's rule is given for them (101 FR-020), by target.
 */
function heldLists(seed: number) {
  const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const pick = <X>(of: X[]) => of[Math.floor(chance() * of.length)]!;
  return (k: number) => {
    let places = 20;
    const now = T + (chance() < 0.5 ? 0 : Math.round(chance() * 6 * H));
    // Looked at on a later evening than the list's last night, or in that night.
    const later = chance() < 0.4;
    const night = { end: later ? DAWN - 24 * H : DAWN, sunrise: later ? DAWN - 23 * H : DAWN + H };
    const ups: Record<string, Span[]> = {};
    const items: PlanItem[] = [];
    const mosaics: PlanMosaic[] = [];
    const panels: Record<string, Photo[]> = {};
    const seen = { begun: false, tonight: false, last: false };
    const item = (target: string, duration_s: number, more: Partial<PlanItem> = {}): PlanItem => ({
      target,
      name: target,
      keep_subs: true,
      duration_s,
      stacked_s: 0,
      stacked_subs: 0,
      runs: 0,
      failures: 0,
      saved_runs: [],
      done: false,
      short: false,
      expected_s: duration_s,
      ...more,
    });
    for (let i = 0; i < 2 + Math.floor(chance() * 3); i += 1) {
      const from = T + (chance() < 0.5 ? 0 : Math.round(chance() * 8 * H));
      const until = chance() < 0.4 ? DAWN : Math.min(DAWN, from + Math.round((0.2 + chance() * 9) * H));
      const [columns, rows] = [1 + Math.floor(chance() * 3), 1 + Math.floor(chance() * 3)];
      const kind = pick(["single", "pending", "fixed", "fixed", "fixed", "typed"] as const);
      const id = `${k}x${i}`;
      if (kind === "single" || columns * rows < 2 || columns * rows > places - 3) {
        const own = pick([30 * MIN, H, 2.5 * H]);
        ups[id] = [[from, until]];
        items.push(item(id, own));
        panels[id] = [{ of: 0, share: own, got: 0, spans: ups[id] }];
        continue;
      }
      places -= columns * rows;
      const name = `${id} mosaic`;
      ups[name] = [[from, until]];
      // A typed step is counted in nights only when there is more than one.
      const nights = kind === "typed" ? pick([2, 3]) : pick([1, 2, 3]);
      const each = pick([10, 15, 20, 30, 40, 60]) * MIN;
      const at = mosaics.length;
      const opens = now + Math.round((chance() - 0.5) * 6 * H);
      const window: [number, number] = [opens, opens + Math.round((0.5 + chance() * 7) * H)];
      const spans: Span[] =
        kind === "fixed" ? [[Math.max(from, window[0]), Math.min(until, window[1])]] : [[from, until]];
      const less: Grid["less"] = {};
      for (const n of numbers({ columns, rows }).slice(1)) if (chance() < 0.1) less[n] = pick(["half", "stars", "out"]);
      const places_: (number | null)[] = [];
      panels[name] = [];
      const order = numbers({ columns, rows });
      if (kind === "typed") order.sort((a, b) => ((b - 1) % columns) - ((a - 1) % columns) || b - a);
      for (const n of numbers({ columns, rows })) places_[n - 1] = null;
      for (const n of order) {
        if (less[n] === "out") continue;
        const d = partOf(less[n], each);
        // Nothing of a mosaic that is not fixed yet has been photographed.
        const before = kind === "pending" ? 0 : Math.min(nights, pick([0, 0, 0.25, 0.5, 1, 1.5, 1.75, 2, 2.5, 3]));
        const tonight = d * Math.min(1, nights - before);
        const lit = !later && kind !== "pending" && tonight > 0 && chance() < 0.3;
        const s = lit ? Math.round(chance() * tonight) : 0;
        const done = tonight - s < Math.min(LEAST_S, tonight / 2);
        const had = tonight === 0 || (s > 0 && done) ? Math.min(nights, before + 1) : before + s / d;
        const stacked_s = Math.round(before * d) + s;
        const saved_runs = [
          ...(before > 0 ? [runAt(now - 30 * H)] : []),
          // Tonight's runs began in the evening.
          ...(s > 0 ? [runAt(T - 30 * MIN)] : []),
        ];
        places_[n - 1] = items.length;
        items.push(
          item(`${name} ${n}`, d, {
            panel: { mosaic: at, number: n },
            stacked_s,
            stacked_subs: Math.ceil(stacked_s / 30),
            saved_runs,
            done: had >= nights,
            ...(stacked_s > 0 && { nights_had: hundredth(had), left_s: s > 0 && done ? 0 : tonight - s }),
          }),
        );
        // One that has had all of its nights is finished, and not among those that are still to get their time.
        if (had >= nights) continue;
        if (before > 0) seen.begun = true;
        if (s > 0) seen.tonight = true;
        if (nights - before < 1) seen.last = true;
        panels[name].push({
          of: 0,
          share: tonight,
          got: s > 0 && done ? tonight : s,
          spans,
          ...(kind !== "typed" && { panel: { mosaic: at, fixed: kind === "fixed", nights: before } }),
        });
      }
      const step: [number, number] = [20, 20];
      const grid = { angle_deg: 40, step_arcmin: step, fixed: kind === "fixed" };
      const marked = (which: string) => numbers({ columns, rows }).filter((n) => less[n] === which);
      mosaics.push({
        name: id,
        columns,
        rows,
        ...(kind === "typed" && { step_arcmin: 19 }),
        ...(kind !== "typed" && { grid }),
        ...(kind === "fixed" && { window }),
        covers_arcmin: [columns * 20, rows * 20],
        panels: places_,
        request: {
          target: id,
          keep_subs: true,
          duration_s: each,
          mosaic: {
            columns,
            rows,
            ...(kind === "typed" && { step_arcmin: 19 }),
            ...(kind === "fixed" && { grid: { angle_deg: 40, step_arcmin: step } }),
            ...(nights > 1 && { nights }),
            half: marked("half"),
            stars_only: marked("stars"),
            leave_out: marked("out"),
          },
        },
      });
    }
    const plan: PlanView = {
      state: "ended",
      by: "page",
      items,
      mosaics,
      current: null,
      rest: { alt_deg: 0, az_deg: 0 },
      rest_at_end: true,
      next: null,
      night,
      expected: [],
      disk: { need_bytes: null, free_bytes: null },
      alerts: [],
      message: "",
      ended: { reason: later ? "night_end" : "stopped", at: later ? night.end : now - MIN, message: "", rested: true },
    };
    return { now, plan, ups, panels, later, seen };
  };
}

/** What the console's rule makes of those panels, put on its list in the page's order. */
function played101(turns: Turn[], panels: Record<string, Photo[]>, now: number) {
  let mosaics = 0;
  const list = turns.flatMap(({ id }, of) => {
    const mine = panels[id]!;
    // The order goes by each mosaic's place on the list.
    const at = mine[0]?.panel != null ? mosaics++ : 0;
    return mine.map((p): Photo => ({ ...p, of, ...(p.panel != null && { panel: { ...p.panel, mosaic: at } }) }));
  });
  const { runs, items } = forecast(list, now);
  return turns.map(({ id, grid }, of) => {
    const mine = runs.filter((r) => r.of === of);
    return {
      id,
      start: mine[0]?.start ?? null,
      end: mine.at(-1)?.end ?? null,
      broken: mine.some((r) => r.broken),
      ...(grid != null && { fit: items.filter((i) => i.of === of && over(i)).length }),
    };
  });
}

describe("a night with mosaics of more than one night (101 US10-S5)", () => {
  it("is what the console's rule makes of what it says each panel still gets", () => {
    const list = heldLists(23);
    const seen = { begun: 0, tonight: 0, last: 0, later: 0, broken: 0, part: 0 };
    for (let k = 0; k < 400; k += 1) {
      const { now, plan, ups, panels, later, seen: has } = list(k);
      const wants = listOf(plan, now).map((w) => wanted(w, ups[w.id]!));
      const turns = share(wants, now);
      const said_ = inMinutes(told(turns));
      expect(said_, JSON.stringify({ now, plan, ups })).toEqual(inMinutes(played101(turns, panels, now)));
      seen.begun += Number(has.begun);
      seen.tonight += Number(has.tonight);
      seen.last += Number(has.last);
      seen.later += Number(later);
      seen.broken += Number(said_.some((t) => t.broken));
      seen.part += Number(said_.some((t) => "fit" in t && t.fit! > 0 && t.fit! < panels[t.id]!.length));
    }
    // The lists are no use unless these things happen in them.
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(20);
  });
});
