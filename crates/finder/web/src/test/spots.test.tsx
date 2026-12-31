// A night's list of places that were typed in by their numbers: what its rows, its title and its picture call them.
import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fresh, headline, night, open, press, tap, type Body, type Recorded } from "./page";

fresh();
beforeEach(() => vi.stubGlobal("scrollTo", () => {}));

const H = 3600;
/** 11:35 PM on a December evening in the middle of the United States. */
const T = Date.UTC(2026, 11, 28, 5, 35) / 1000;
const [HORSEHEAD, BETWEEN, FLAME, NOWHERE] = [
  "05h41m25.0s -02d29m00s",
  "05h41m25.0s -02d05m00s",
  "05h42m10.0s -01d50m00s",
  "05h33m00.0s -05d03m00s",
];
const numbers = (h: string, d: string) => `${h.replace(" ", "\u00a0")}, −${d.replace(" ", "\u00a0")}`;

const item = (name: string, more: Body = {}): Body => ({
  ...{ target: name, name, duration_s: 1.5 * H, keep_subs: true, stacked_s: 0, stacked_subs: 0 },
  ...{ runs: 0, failures: 0, done: false, expected_s: 1.5 * H, short: false },
  ...more,
});

/** The Horsehead has been photographed for half an hour, and the other three come after it. */
async function under(state: "running" | "ready", edit: (n: Recorded) => void = () => {}) {
  const on = state === "running";
  const list = [HORSEHEAD, BETWEEN, FLAME, NOWHERE];
  const plan: Body = {
    ...{ state, by: "page", rest_at_end: true, alerts: [], message: "" },
    items: list.map((name, i) => item(name, i === 0 && on ? { stacked_s: 1800, stacked_subs: 90, runs: 1 } : {})),
    expected: list.map((_, i) => {
      const start = T + i * 1.5 * H - (on ? 2040 : 0);
      return { item: i, start, stacking_from: start + 240, end: start + 1.5 * H, until: "share" };
    }),
    current: on ? { item: 0, target: HORSEHEAD, run: "r", stacking_since: T - 1800 } : null,
    disk: { need_bytes: 9e9, free_bytes: 9e11 },
    night: { sunset: T - 6 * H, start: T - 5 * H, end: T + 8 * H, sunrise: T + 9 * H },
  };
  const first = night(on ? "runStacking" : "runEnded", (n) => {
    n.session.time = T;
    n.session["site"] = { lat_deg: 35, lon_deg: -97 };
    n.imaging["focus"] = { unit: "px", aid: undefined, record: { tonight: { value: 3, at: T - 2 * H } } };
    for (const step of n.setup["steps"] as Body[])
      if (["equipment", "first_solve", "imaging_focus"].includes(String(step["id"]))) step["state"] = "done";
    if (!on) return;
    const at = { id: HORSEHEAD, name: HORSEHEAD, ra_deg: 85.354167, dec_deg: -2.483333 };
    Object.assign(n.session["target"] as Body, { ...at, messier: null, common_names: [] });
    Object.assign(n.imaging["run"] as Body, {
      ...{ id: "r", by: "plan", target: at, started_at: T - 2040, stacking_since: T - 1800, limit_at: T + H },
      settings: { duration_s: 1.5 * H, subs: null, keep_subs: true },
      subs: { stacked: 90, dropped: {} },
    });
    Object.assign(n.imaging["stack"] as Body, { stacked: 90, taken: 90, exposure_s: 1800 });
    edit(n);
  });
  // Where such a place is the page asks the console, as of anything that is not on its own list.
  const place = { id: HORSEHEAD, messier: null, common_names: [], kind: "Sky position", family: "position" };
  const found = {
    ...place,
    ra_deg: 85.354167,
    dec_deg: -2.483333,
    constellation: "Ori",
    mag: null,
    class: "pointable",
  };
  await open(first, { answer: { "/api/imaging/plan": () => plan, "/api/targets": () => [found] } });
  const { getNight } = await import("../console");
  await waitFor(() => expect(getNight().plan).not.toBeNull());
}

describe("a night's list of places that were typed in", () => {
  it("says what is photographed when, with the numbers behind each name", async () => {
    await under("running");
    await waitFor(() => expect(document.querySelectorAll(".night li:has(b)").length).toBe(4));
    const rows = [...document.querySelectorAll(".night li b")].map((b) => b.textContent);
    expect(rows).toEqual([
      `Horsehead Nebula ${numbers("05h 41m", "2° 29′")}`,
      `NGC 2023 ${numbers("05h 41m", "2° 05′")}`,
      `Flame Nebula ${numbers("05h 42m", "1° 50′")}`,
      // Nothing that anybody knows is in the picture there.
      numbers("05h 33m", "5° 03′"),
    ]);
  });

  it("names the one that is on in the title and under its picture", async () => {
    await under("running");
    await waitFor(() => expect(headline()).toMatch(/^Horsehead Nebula, 1 h left/));
    expect(document.body.textContent).toMatch(/Horsehead Nebula done \d/);
    expect(document.body.textContent).not.toMatch(/this spot/i);
  });

  it("keeps the numbers of the one that is on, with nothing known near it", async () => {
    const at = { id: NOWHERE, name: NOWHERE, ra_deg: 83.25, dec_deg: -5.05 };
    await under("running", (n) => {
      Object.assign(n.session["target"] as Body, at);
      Object.assign(n.imaging["run"] as Body, { target: at });
    });
    await waitFor(() => expect(headline()).toContain(`${numbers("05h 33m", "5° 03′")}, 1 h left`));
    expect(document.body.textContent).toContain(`${numbers("05h 33m", "5° 03′")} done `);
    expect(document.body.textContent).not.toMatch(/this spot/i);
  });

  it("names it on the sky as well, on the way there", async () => {
    await under("running", (n) => {
      Object.assign(n.imaging["run"] as Body, { state: "slewing", stacking_since: null, limit_at: null });
      n.imaging["stack"] = null;
      const goto = { target_id: HORSEHEAD, state: "slewing", correction: 0, destination: { alt_deg: 45, az_deg: 150 } };
      n.session["goto"] = { ...(n.session["goto"] as Body), ...goto };
      Object.assign(n.session["mount"] as Body, { moving: true });
    });
    await waitFor(() => expect(headline()).toBe("Moving to Horsehead Nebula"));
    const sky = [...document.querySelectorAll("svg text")].map((t) => t.textContent);
    expect(sky).toContain("Horsehead Nebula");
    expect(document.body.textContent).not.toContain("05h");
  });

  it("has the same names on the page where the list is made", async () => {
    await under("ready");
    await tap("Choose");
    await tap("Tonight's list");
    await waitFor(() => expect(headline()).toMatch(/^4 targets, until \d/));
    await waitFor(() => expect(document.querySelector(".plate")!.textContent).toBe("Horsehead Nebula. Star chart"));
    const row = screen.getByRole("button", { name: /^Flame Nebula/ });
    expect(row.textContent).toContain(`Flame Nebula${numbers("05h 42m", "1° 50′")}`);
    await press(row);
    expect(screen.getAllByRole("button", { name: /^(Horsehead Nebula|NGC 2023)/ }).length).toBe(2);
  });
});
