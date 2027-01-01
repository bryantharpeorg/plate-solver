// The question before a night is ended, while the last panel of a mosaic is on: it has no tick until its run has
// ended, and the question goes by the time it has had.
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlanMosaicRequest, PlanRequestItem } from "../api";
import { fresh, night, open, tap, type Body, type Recorded } from "./page";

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
/** How the console names a panel: by how far it is from the middle one. */
const placed = (name: string, { columns, rows, step_arcmin: step = 19 }: PlanMosaicRequest, i: number) => {
  const [x, y] = [((i - 1) % columns) - (columns - 1) / 2, (rows - 1) / 2 - Math.floor((i - 1) / columns)];
  const off = (v: number, more: string, less: string) =>
    v === 0 ? "" : ` ${Math.abs(v) * step}' ${v > 0 ? more : less}`;
  return `${name}${off(x, "W", "E")}${off(y, "N", "S")}`;
};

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

/** It has had all of its time, and there is a picture of it. */
const DONE = { stacked_s: 1200, stacked_subs: 40, runs: 1, done: true, saved_runs: ["2026-12-22T20-40-00"] };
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

/** What the page says when the night is to be ended with the ninth panel on, which has this many seconds. */
async function asked(seconds: number, more: Body = {}) {
  const plan = under(8);
  const { item } = plan["current"] as { item: number };
  Object.assign((plan["items"] as Body[])[item]!, {
    stacked_s: seconds,
    stacked_subs: seconds / 30,
    done: false,
    ...more,
  });
  await open(onIt(plan), { answer: { "/api/imaging/plan": () => plan } });
  await tap("End the night");
  return screen.getByText(/ will be saved\. /).textContent;
}

describe("ending the night with the last panel of a mosaic on", () => {
  it("says the rest won't be photographed once that panel has had its time", async () => {
    expect(await asked(1200)).toMatch(/The rest of the list won't be photographed\.$/);
  });

  it("says the rest waits for another night while it has not", async () => {
    expect(await asked(600)).toMatch(/The rest of the list waits for another night\.$/);
  });

  it("says so too while a panel carried on from another night has not had its night", async () => {
    // 900 s of them are from the night before.
    expect(await asked(930, { nights_had: 0.78 })).toMatch(/The rest of the list waits for another night\.$/);
  });

  it("says so too while the last of a panel's 300 photos is still to come", async () => {
    const last = { duration_s: undefined, subs: 300, stacked_subs: 299, nights_had: 1, left_subs: 1 };
    expect(await asked(8970, last)).toMatch(/The rest of the list waits for another night\.$/);
  });
});
