// The photograph for going to bed: it goes on until its hour, and then the telescope puts itself away. The console has
// that as a list with one target on it. Nobody who asked for a photograph is to hear of a list.
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clock } from "../words";
import { button, fresh, headline, later, night, open, press, tap, type Body } from "./page";
import nights from "./nights.json";

fresh();
beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  localStorage.clear();
});
afterEach(async () => {
  cleanup();
  await later(30);
});

const H = 3600;
/** 10 PM on a December evening on the east coast of the United States, when M42 is up till four. */
const T = Date.UTC(2026, 11, 23, 3) / 1000;
const M42 = structuredClone(nights.runTracking.session.target) as unknown as Body;
const RUN = "2026-12-23T03-00-05Z-M42";

const listed = (item: Body, more: Body = {}): Body => ({
  state: "ready",
  by: "page",
  items: [
    { name: item["target"], stacked_s: 0, stacked_subs: 0, runs: 0, failures: 0, done: false, short: false, ...item },
  ],
  current: null,
  rest: { alt_deg: 16, az_deg: 0 },
  rest_at_end: true,
  next: null,
  night: { end: T + 9 * H, sunrise: T + 10 * H },
  expected: [{ item: 0, start: T, stacking_from: T + 60, end: T + 6 * H, until: "set" }],
  disk: { need_bytes: 9e9, free_bytes: 9e11 },
  alerts: [],
  message: "",
  ended: null,
  ...more,
});

/** The telescope follows M42 at a console that does with a list of one what the real one does, when a test says so. */
async function begin({ plan = null, place = "#choose/M42" }: { plan?: Body | null; place?: string } = {}) {
  history.replaceState(null, "", `/${place}`);
  const kept = { plan };
  const answer = { "/api/imaging/plan": () => kept.plan };
  const first = night("runTracking", (n) => {
    n.session.time = T;
    n.session["site"] = { lat_deg: 35, lon_deg: -75 };
    n.session["track"] = { wanted: true, state: "tracking", target: M42 };
    n.imaging["focus"] = { unit: "px", record: { tonight: { value: 3, at: T } } };
    n.imaging["run"] = undefined;
    n.imaging["stack"] = undefined;
    for (const step of (n.setup as { steps: Body[] }).steps)
      if (["equipment", "first_solve", "imaging_focus"].includes(String(step["id"]))) step["state"] = "done";
  });
  const at = await open(first, { answer });
  const own = () => at.now.imaging["run"] as Body;
  const follow = (on: boolean) =>
    Object.assign(at.now.session["track"] as Body, { wanted: on, state: on ? "tracking" : "off" });
  const said = () => JSON.parse(/\{.*/.exec(at.told.at(-1)!)![0]) as { items: Body[] };
  /** The photograph is saved, and the list with it is over. */
  const end = (reason: string, rested: boolean) => {
    const { time } = at.now.session;
    const saved = { reason: reason === "done" ? "too_low" : "stopped", at: time, message: "", saved: true };
    if (own()["state"] === "stacking") Object.assign(own(), { state: "ended", ended: { ...saved, track_on: false } });
    const [item] = kept.plan!["items"] as Body[];
    const its = own()["state"] === "ended" ? { runs: 1, saved_runs: [RUN] } : {};
    const ended = { reason, at: time, message: "", rested };
    kept.plan = { ...kept.plan, state: "ended", items: [{ ...item, ...its }], current: null, expected: [], ended };
    follow(false);
    at.now.session["mount"] = { ...(at.now.session["mount"] as Body), moving: false };
    if (rested) Object.assign(at.now.imaging["settings"] as Body, { cooler_on: false });
    return kept.plan;
  };
  Object.assign(at.answer, {
    "PUT /api/imaging/plan": () => (kept.plan = said().items[0] != null ? listed(said().items[0]!) : null),
    "POST /api/imaging/plan/start": () => (kept.plan = { ...kept.plan, state: "running" }),
    "POST /api/imaging/plan/stop": () => end("plan_stopped", false),
    "POST /api/track": () => (follow(true), at.now.session),
  });
  return {
    at,
    kept,
    end,
    /** It has got to M42 and taken so many photos. */
    async photos(stacked: number) {
      at.now.session.time += 600;
      const from = at.now.session.time - 300;
      at.now.imaging["run"] = {
        ...structuredClone(nights.runStacking.imaging.run),
        id: RUN,
        by: "plan",
        started_at: from - 60,
        stacking_since: from,
        limit_at: from + 12 * H,
        settings: { subs: null, duration_s: 12 * H, keep_subs: true },
        subs: { stacked, dropped: {} },
        folder: `runs/${RUN}`,
      };
      const [item] = kept.plan!["items"] as Body[];
      const current = { item: 0, target: "M42", run: RUN, stacking_since: from };
      kept.plan = { ...kept.plan, current, items: [{ ...item, stacked_subs: stacked }] };
      await look();
    },
    /** What it was asked to do with the camera and the mount. */
    orders: () => at.told.filter((t) => !t.startsWith("PUT /api/session")),
  };
}
/** Ask the console again at once, as a phone does that is taken out of a pocket. */
const look = () => act(async () => void document.dispatchEvent(new Event("visibilitychange")));

const lengths = () => within(screen.getByRole("group", { name: "How long" }));
const pick = (name: RegExp) => press(lengths().getByRole("button", { name }));
/** What can be read under the title. */
const line = () => document.querySelector("header.say p:not([aria-hidden])")?.textContent ?? "";
const offered = () => [...document.querySelectorAll(".act button, .others button")].map((b) => b.textContent);
/** Have it do that after its hour. What it begins with goes by the phone's own clock, and so by where a test runs. */
async function then(what: "puts itself away" | "stays on M42") {
  await pick(/^Until/);
  if (line() !== `Then it ${what}.`) await tap(/^(puts itself away|stays on M42)/);
  expect(line()).toBe(`Then it ${what}.`);
}
const LIST = 'PUT /api/imaging/plan {"items":[{"target":"M42","until_set":true,"keep_subs":true}]}';
const START = "POST /api/imaging/plan/start";
/** It is under way, and has so many photos. */
async function going(photos: number) {
  const night = await begin();
  await then("puts itself away");
  await tap("Photograph M42");
  await waitFor(() => expect(headline()).toBe("Moving to M42"));
  await night.photos(photos);
  await waitFor(() => expect(headline()).toMatch(/ left$/));
  return night;
}

describe("a photograph until an hour", () => {
  it("says what comes then, and a tap on that changes it", async () => {
    await begin();
    await pick(/^2 h/);
    const about = line();
    expect(about).not.toMatch(/^Then/);
    await pick(/^Until/);
    // It is for going to bed, unless there is evening left. That goes by the clock of wherever this runs.
    const evening = /PM/.test(lengths().getByRole("button", { name: /^Until/ }).textContent!);
    expect(line()).toBe(`Then it ${evening ? "stays on M42" : "puts itself away"}.`);
    await then("puts itself away");
    await tap(/^puts itself away/);
    expect(line()).toBe("Then it stays on M42.");
    await pick(/^2 h/);
    expect(line()).toBe(about);
  });

  it("is a list of one where the telescope puts itself away, and one photograph where it stays", async () => {
    const { orders } = await begin();
    await then("puts itself away");
    await tap("Photograph M42");
    await waitFor(() => expect(orders()).toEqual([LIST, START]));
    cleanup();
    const other = await begin();
    await then("stays on M42");
    await tap("Photograph M42");
    await waitFor(() => expect(other.orders()).toEqual([expect.stringMatching(/^POST \/api\/imaging\/run /)]));
  });

  it("is a list of so many seconds where somebody has typed the hour", async () => {
    const { orders } = await begin();
    await then("puts itself away");
    await later(550);
    await tap(/Type another hour/);
    const typed = clock(T + 7500).replace(/\D/g, "");
    await act(async () => void fireEvent.change(screen.getByRole("textbox"), { target: { value: typed } }));
    await act(async () => void fireEvent.blur(screen.getByRole("textbox")));
    await then("puts itself away");
    await tap("Photograph M42");
    await waitFor(() => expect(orders()).toEqual([LIST.replace('"until_set":true', '"duration_s":7500'), START]));
  });

  it("only stays where it is as long as somebody still wants the console's list", async () => {
    const { orders } = await begin({ plan: listed({ target: "M81", duration_s: 7200, keep_subs: true }) });
    await pick(/^Until/);
    await waitFor(() => expect(line()).toBe("A long cloud ends it."));
    await tap("Photograph M42");
    await waitFor(() => expect(orders()).toEqual([expect.stringMatching(/^POST \/api\/imaging\/run /)]));
  });

  it("leaves no list behind where the console says no", async () => {
    const { at, kept, orders } = await begin();
    await then("puts itself away");
    at.refuse.push(["/api/imaging/plan/start", 409, "the mount is not connected"]);
    await tap("Photograph M42");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("The mount is not connected."));
    await waitFor(() => expect(kept.plan).toBeNull());
    // It sinks before the console would begin it, and then it would only be put away.
    const put = at.answer["PUT /api/imaging/plan"]!;
    at.answer["PUT /api/imaging/plan"] = () => {
      const plan = put() as Body | null;
      return plan && (kept.plan = { ...plan, expected: [] });
    };
    at.told.length = 0;
    await tap("Photograph M42");
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("M42 is low too soon for that. Have it stay there instead."),
    );
    await waitFor(() => expect(kept.plan).toBeNull());
    expect(orders()).not.toContain(START);
  });
});

describe("a list of one", () => {
  it("is a photograph to whoever looks at it, and ended like one", async () => {
    const { orders } = await going(40);
    expect(line()).toMatch(/^40 photos, none thrown away\./);
    expect(offered()).toEqual(["End and save"]);
    await tap("End and save");
    const asked = screen.getByRole("dialog");
    expect(asked.textContent).toContain("End M42 now?");
    await press(within(asked).getByRole("button", { name: "End and save" }));
    await waitFor(() => expect(headline()).toBe("40 photos of M42"));
    // It lets go of M42 at its end, and a photograph doesn't.
    await waitFor(() =>
      expect(orders().slice(2)).toEqual(['POST /api/imaging/plan/stop {"rest":false}', 'POST /api/track {"on":true}']),
    );
    expect(line()).not.toMatch(/away|cooler|tube/);
  });

  it("isn't followed again where it had been let go of already", async () => {
    const { at, kept, orders } = await going(40);
    Object.assign(at.now.imaging["run"] as Body, {
      state: "ended",
      ended: { reason: "subs_failing", at: at.now.session.time, message: "", saved: false, track_on: false },
    });
    Object.assign(at.now.session["track"] as Body, { wanted: false, state: "off" });
    kept.plan = { ...kept.plan, state: "paused", current: null, next: { at: at.now.session.time + 900 } };
    await look();
    await waitFor(() => expect(headline()).toBe("Nothing saved, twice in a row"));
    await tap("End it");
    await waitFor(() => expect(headline()).not.toBe("Nothing saved, twice in a row"));
    await later(300);
    expect(orders().slice(2)).toEqual(['POST /api/imaging/plan/stop {"rest":false}']);
  });

  it("goes on after a restart with photos as long as before", async () => {
    const { at, kept, orders } = await going(40);
    const its = at.now.imaging["settings"] as Body;
    its["exposure_ms"] = 10_000;
    at.now.imaging["stack"] = { ...structuredClone(nights.runStacking.imaging.stack), id: RUN, stacked: 40 };
    await look();
    await later(300);
    at.told.length = 0;
    // Its computer is on again. All it still knows is the list, and what it was in the middle of.
    its["exposure_ms"] = 1000;
    Object.assign(at.now.imaging, { run: undefined, stack: undefined, unfinished_run: `runs/${RUN}` });
    const alerts = [{ kind: "restarted", at: at.now.session.time, message: "" }];
    kept.plan = { ...kept.plan, current: null, alerts };
    await look();
    await waitFor(() => expect(headline()).toBe("Going back to M42"));
    await waitFor(() => expect(orders()).toEqual(['PUT /api/imaging/settings {"exposure_ms":10000}']));
    await later(300);
    expect(orders()).toHaveLength(1);
  });

  it("puts the telescope away, and is still no list when it is over", async () => {
    const { at, end, kept } = await going(40);
    at.now.session["goto"] = { state: "slewing", target_id: null, correction: 0 };
    Object.assign(at.now.imaging["run"] as Body, {
      state: "ended",
      ended: { reason: "too_low", at: at.now.session.time, message: "", saved: true, track_on: true },
    });
    const items = (kept.plan!["items"] as Body[]).map((i) => ({ ...i, runs: 1, saved_runs: [RUN] }));
    kept.plan = { ...kept.plan, state: "resting", current: null, items };
    await look();
    await waitFor(() => expect(headline()).toBe("Putting the telescope away"));
    expect(line()).toBe("M42: 40 photos stacked and saved.");
    at.now.session["goto"] = { state: "done", target_id: null, correction: 0 };
    end("done", true);
    await look();
    await waitFor(() => expect(headline()).toBe("M42 is done"));
    expect(line()).toBe("40 photos. It has put itself away and the cooler is off.");
    await tap("Next target");
    await waitFor(() => expect(button("Pick several")).toBeTruthy());
  });

  it("can be kept from that by whoever wants to focus again", async () => {
    const { at, kept, orders } = await going(40);
    at.now.session["goto"] = { state: "slewing", target_id: null, correction: 0 };
    Object.assign(at.now.imaging["run"] as Body, {
      state: "ended",
      ended: { reason: "too_low", at: at.now.session.time, message: "", saved: true, track_on: true },
    });
    kept.plan = { ...kept.plan, state: "resting", current: null };
    await look();
    await waitFor(() => expect(headline()).toBe("Putting the telescope away"));
    const told = orders().length;
    const { visit } = await import("../place");
    await act(async () => visit("focus"));
    await tap("Focus again");
    await waitFor(() =>
      expect(orders().slice(told).join()).toMatch(/^POST \/api\/stop,POST \/api\/imaging\/plan\/stop/),
    );
    await waitFor(() => expect(orders()).toContain('POST /api/imaging/focus {"star":true}'));
  });

  it("is begun anew by Shoot again, and puts itself away once more", async () => {
    const { at, end, orders } = await going(40);
    end("done", true);
    await look();
    await waitFor(() => expect(headline()).toBe("M42 is done"));
    at.told.length = 0;
    // It is at rest, and has to be sent there first. How that is to be is on M42's own page.
    await tap("Shoot again");
    expect([location.hash, line()]).toEqual(["#choose/M42", "Then it puts itself away."]);
    expect(orders()).toEqual([]);
    await tap("Photograph M42");
    await waitFor(() => expect(orders()).toEqual([LIST, START]));
    await waitFor(() => expect(headline()).toBe("Moving to M42"));
  });

  it("leaves the camera warm at its end, so the next one cools it again first", async () => {
    const { at, end, orders, photos } = await begin();
    const its = at.now.imaging["settings"] as Body;
    Object.assign(its, { cooler_on: true, set_temp_c: -10 });
    await look();
    await later(300);
    await then("puts itself away");
    await tap("Photograph M42");
    await waitFor(() => expect(headline()).toBe("Moving to M42"));
    await photos(40);
    end("done", true);
    await look();
    await waitFor(() => expect(headline()).toBe("M42 is done"));
    at.told.length = 0;
    at.answer["PUT /api/imaging/settings"] = () => {
      Object.assign(its, JSON.parse(/\{.*/.exec(at.told.at(-1)!)![0]));
      return at.now.imaging;
    };
    await tap("Shoot again");
    await tap("Photograph M42");
    await waitFor(() =>
      expect(orders()).toEqual(['PUT /api/imaging/settings {"cooler_on":true,"set_temp_c":-10}', LIST, START]),
    );
  });

  it("is stopped on its way to be put away where something else is asked for", async () => {
    const { at, kept, orders, end } = await going(40);
    at.now.session["goto"] = { state: "slewing", target_id: null, correction: 0 };
    Object.assign(at.now.imaging["run"] as Body, {
      state: "ended",
      ended: { reason: "too_low", at: at.now.session.time, message: "", saved: true, track_on: true },
    });
    kept.plan = { ...kept.plan, state: "resting", current: null };
    // It goes on with that, whatever it is told. Only Stop ends it.
    at.answer["POST /api/imaging/plan/stop"] = () => kept.plan;
    at.answer["POST /api/stop"] = () => {
      at.now.session["goto"] = { state: "halted", target_id: null, correction: 0 };
      end("done", false);
      return { stopped: true, acknowledged: true };
    };
    await look();
    await waitFor(() => expect(headline()).toBe("Putting the telescope away"));
    at.told.length = 0;
    history.replaceState(null, "", "/#choose/M45");
    await act(async () => void window.dispatchEvent(new PopStateEvent("popstate")));
    await pick(/^1 h/);
    await tap("Photograph M45");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(orders().at(-1)).toMatch(/^POST \/api\/imaging\/run /));
    expect(orders()[0]).toBe("POST /api/stop");
  });
});
