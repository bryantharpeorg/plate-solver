// A night's list while it goes on: changed on the way, held up for the focus, and what of it stays on show.
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  button,
  fresh,
  headline,
  later,
  night,
  open,
  passes,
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
/** 8:55 PM on a December evening in the middle of the United States. */
const T = Date.UTC(2026, 11, 23, 1, 35) / 1000;
const NIGHT = { sunset: T - 2 * H, start: T - H, end: T + 9 * H, sunrise: T + 10 * H };

const item = (name: string, more: Body = {}): Body => ({
  target: name,
  name,
  duration_s: 2 * H,
  keep_subs: true,
  stacked_s: 0,
  stacked_subs: 0,
  runs: 0,
  failures: 0,
  done: false,
  expected_s: 2 * H,
  short: false,
  ...more,
});
const SAVED = { runs: 1, saved_runs: ["2026-12-23T01-05-00Z-M42"] };

/** M42 is on, with half an hour in its picture, and M81 comes after it. */
async function under(edit: (n: Recorded, plan: Body) => void = () => {}, hash = "") {
  const plan: Body = {
    state: "running",
    by: "page",
    items: [item("M42", { stacked_s: 1800, stacked_subs: 90, runs: 1 }), item("M81")],
    expected: [
      { item: 0, start: T - 2040, stacking_from: T - 1800, end: T + 5400, until: "share" },
      { item: 1, start: T + 5400, stacking_from: T + 5640, end: T + 5640 + 2 * H, until: "share" },
    ],
    current: { item: 0, target: "M42", run: "r", stacking_since: T - 1800 },
    alerts: [],
    message: "",
    rest_at_end: true,
    disk: { need_bytes: 9e9, free_bytes: 9e11 },
    night: NIGHT,
  };
  const first = night("runStacking", (n) => {
    n.session.time = T;
    n.session["site"] = { lat_deg: 35, lon_deg: -75 };
    n.imaging["focus"] = { unit: "px", aid: undefined, record: { tonight: { value: 3, at: T - 2 * H } } };
    for (const step of n.setup["steps"] as Body[])
      if (["equipment", "first_solve", "imaging_focus"].includes(String(step["id"]))) step["state"] = "done";
    Object.assign(n.imaging["settings"] as Body, { exposure_ms: 20_000 });
    Object.assign(n.imaging["run"] as Body, {
      id: "r",
      by: "plan",
      settings: { duration_s: 2 * H, subs: null, keep_subs: true },
      started_at: T - 2040,
      stacking_since: T - 1800,
      limit_at: T + 5400,
      subs: { stacked: 90, dropped: {} },
    });
    Object.assign(n.imaging["stack"] as Body, { stacked: 90, taken: 90, exposure_s: 1800 });
    edit(n, plan);
  });
  const kept = { plan };
  const said = () => JSON.parse(at.told.at(-1)!.replace(/^[^{]*/, "")) as Body;
  history.replaceState(null, "", `/${hash}`);
  const at = await open(first, {
    answer: {
      "/api/imaging/plan": () => kept.plan,
      "POST /api/imaging/plan/stop": () => {
        const { run, stack } = at.now.imaging as { run: Body; stack: Body | null };
        const ended = { reason: "stopped", at: T, message: "Stopped", saved: true, track_on: false };
        if (run["state"] !== "ended") Object.assign(run, { state: "ended", ended });
        if (stack != null) {
          stack["state"] = "ended";
          Object.assign((kept.plan["items"] as Body[])[0]!, SAVED);
        }
        // It lets go of the sky with that.
        at.now.session["track"] = { wanted: false, state: "off", ended_reason: "stopped" };
        at.now.session["mount"] = { ...(at.now.session["mount"] as Body), moving: false };
        const { ended: _, ...rest } = kept.plan;
        kept.plan = { ...rest, state: "ended", current: null, ended: { ...ended, rested: false } };
        kept.plan["expected"] = [
          { item: 0, start: T, stacking_from: T + 240, end: T + 5640, until: "share" },
          { item: 1, start: T + 5640, stacking_from: T + 5880, end: T + 5880 + 2 * H, until: "share" },
        ];
        return kept.plan;
      },
      "PUT /api/imaging/plan": () => {
        const items = (said()["items"] as Body[]).map((i) => item(String(i["target"]), i));
        let from = T;
        const expected = items.map((i, n) => {
          const [start, seconds] = [from, i["until_set"] === true ? 2 * H : (i["duration_s"] as number)];
          Object.assign(i, { expected_s: seconds });
          from += 240 + seconds;
          return { item: n, start, stacking_from: start + 240, end: from, until: "share" };
        });
        return (kept.plan = { ...kept.plan, state: "ready", items, ended: null, expected });
      },
      "PUT /api/imaging/plan/rest_at_end": () => (kept.plan = { ...kept.plan, ...said() }),
      "POST /api/imaging/plan/start": () =>
        (kept.plan = { ...kept.plan, state: "running", ended: null, current: { item: 0, target: "M42", run: null } }),
      "PUT /api/imaging/settings": () => {
        Object.assign(at.now.imaging["settings"] as Body, said());
        return at.now.imaging;
      },
    },
  });
  const { getNight } = await import("../console");
  await waitFor(() => expect(getNight().plan).not.toBeNull());
  return { at, kept };
}
const STOP = 'POST /api/imaging/plan/stop {"rest":false}';
const ON = 'POST /api/imaging/plan/start {"carry_on":true}';
/** What can be read under the title. */
const line = () => document.querySelector("header.say p:not([aria-hidden])")?.textContent ?? "";
const row = (name: RegExp) => screen.getByRole("button", { name });
const listed = () => screen.getAllByRole("listitem").filter((li) => li.closest(".night") != null);

describe("a night's list that is changed on the way", () => {
  it("says what that costs, keeps the picture, and goes on with what is missing", async () => {
    const { at } = await under();
    await tap("Change");
    expect(screen.getByText("Change the list?")).toBeTruthy();
    expect(
      screen.getByText("M42's picture ends here with 30 min and is kept. What is missing goes back on the list."),
    ).toBeTruthy();
    expect(at.told).toEqual([]);
    await tap("Change the list");
    await waitFor(() => expect(headline()).toMatch(/^2 targets, until \d/));
    expect(at.told).toEqual([STOP]);
    // Nobody has ended the night, and how far it has got is on the list.
    await later(300);
    expect(document.querySelector(".away button")).toBeNull();
    // It has half an hour of its two.
    expect(row(/^Orion Nebula/).textContent).toMatch(/, 1 h 30 min$/);
    await tap("Carry on with the night");
    await waitFor(() => expect(at.told).toEqual([STOP, ON]));
  });

  it("says that it waits while somebody looks at another step, and is one tap away", async () => {
    await under();
    await tap("Change");
    await tap("Change the list");
    await waitFor(() => expect(headline()).toMatch(/^2 targets, until \d/));
    const strip = () => document.querySelector<HTMLElement>(".away button");
    await tap("Start");
    await waitFor(() => expect(strip()?.textContent).toBe("Tonight's list is waiting"));
    await press(strip()!);
    await waitFor(() => expect(headline()).toMatch(/^2 targets, until \d/));
    expect(strip()).toBeNull();
    expect(button("Carry on with the night")).toBeTruthy();
    // Where the wide button leads to it anyway there is no line about it, until that is about another target.
    await tap("Choose");
    await waitFor(() => expect(button("Tonight's list")).toBeTruthy());
    expect(strip()).toBeNull();
    await tap(/^Pacman Nebula/);
    await waitFor(() => expect(strip()?.textContent).toBe("Tonight's list is waiting"));
    expect(screen.queryByRole("button", { name: "Tonight's list" })).toBeNull();
  });

  it("keeps what was finished by then among the night's rows", async () => {
    const got = { duration_s: 300, stacked_s: 300, stacked_subs: 15, done: true };
    const { at, kept } = await under((_, plan) => {
      const items = plan["items"] as Body[];
      items.unshift(item("M45", { ...got, runs: 1, saved_runs: ["2026-12-23T00-40-00Z-M45"] }));
      (plan["current"] as Body)["item"] = 1;
      for (const run of plan["expected"] as Body[]) run["item"] = Number(run["item"]) + 1;
    });
    const rows = () => listed().map((li) => li.textContent);
    expect(rows()[0]).toMatch(/M45.*5 min, 15 photos/);
    await tap("Change");
    await tap("Change the list");
    await waitFor(() => expect(row(/^Bode's Galaxy/)).toBeTruthy());
    await press(row(/^Bode's Galaxy/));
    await tap(/^Minutes for M81: 2 h\./);
    await type(screen.getByRole<HTMLInputElement>("textbox", { name: "Minutes for M81" }), "100");
    await waitFor(() => expect(kept.plan["state"]).toBe("ready"));
    await tap("Carry on with the night");
    await waitFor(() => expect(at.told.at(-1)).toMatch(/plan\/start/));
    // It is on the console's list no more.
    expect(at.told.filter((t) => t.startsWith("PUT /api/imaging/plan ")).at(-1)).not.toMatch(/M45/);
    kept.plan = { ...kept.plan, current: { item: 0, target: "M42", run: "r2" } };
    await passes(at, 300, (n) => {
      const { ended: _, ...run } = n.imaging["run"] as Body;
      n.imaging["run"] = { ...run, id: "r2", state: "stacking", stacking_since: n.session.time };
    });
    await waitFor(() => expect(rows()[0]).toMatch(/M45.*5 min, 15 photos/));
  });

  it("goes on photographing when somebody thinks better of it", async () => {
    const { at } = await under();
    await tap("Change");
    await tap("Keep going");
    await later(50);
    expect(at.told).toEqual([]);
    expect(headline()).toMatch(/^M42, /);
  });

  it("asks no more about a target once it has gone on to the next one by itself", async () => {
    const { at, kept } = await under();
    await tap("Change");
    expect(screen.getByText(/^M42's picture ends here/)).toBeTruthy();
    kept.plan = { ...kept.plan, current: { item: 1, target: "M81", run: "r2" } };
    await passes(at, 10, (n) => Object.assign(n.imaging["run"] as Body, { id: "r2", stacking_since: null }));
    await waitFor(() => expect(screen.queryByText("Change the list?")).toBeNull());
    expect(at.told).toEqual([]);
  });

  it("is still the same night once something about it is another", async () => {
    const { at, kept } = await under();
    await tap("Change");
    await tap("Change the list");
    await waitFor(() => expect(row(/^Bode's Galaxy/)).toBeTruthy());
    await press(row(/^Bode's Galaxy/));
    await tap("Remove");
    // To the console that is a new list, and M42 on it asks for what it lacks.
    await waitFor(() => expect(kept.plan).toMatchObject({ state: "ready", items: [{ target: "M42" }] }));
    expect((kept.plan["items"] as Body[])[0]).toMatchObject({ duration_s: 5400 });
    await tap("Carry on with the night");
    await waitFor(() => expect(at.told.at(-1)).toBe("POST /api/imaging/plan/start"));
  });

  it("takes minutes that somebody types", async () => {
    const { kept } = await under(() => {}, "#night");
    await tap("Change");
    await tap("Change the list");
    await waitFor(() => expect(row(/^Orion Nebula/)).toBeTruthy());
    await press(row(/^Bode's Galaxy/));
    await tap(/^Minutes for M81: 2 h\./);
    const field = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Minutes for M81" });
    expect(field().value).toBe("120");
    await type(field(), "1 h 40");
    await waitFor(() => expect(kept.plan["state"]).toBe("ready"));
    expect((kept.plan["items"] as Body[]).find((i) => i["target"] === "M81")).toMatchObject({ duration_s: 6000 });
    expect(button(/^Minutes for M81: 1 h 40 min\./)).toBeTruthy();
  });
});

async function type(field: HTMLInputElement, text: string) {
  const { fireEvent } = await import("@testing-library/react");
  await act(async () => void fireEvent.change(field, { target: { value: text } }));
  await act(async () => void fireEvent.blur(field));
}

describe("the last one on the list", () => {
  it("costs no other when it is ended", async () => {
    const asked = async (edit: (n: Recorded, plan: Body) => void) => {
      cleanup();
      await under(edit);
      await tap("End the night");
      return document.querySelector(".over")!.textContent;
    };
    expect(await asked(() => {})).toContain(
      "M42's 90 photos will be saved. The rest of the list won't be photographed.",
    );
    const last = await asked((_, plan) => void (plan["expected"] = (plan["expected"] as Body[]).slice(0, 1)));
    expect(last).toContain("M42's 90 photos will be saved.");
    expect(last).not.toContain("rest of the list");
  });
});

describe("a night's list that waits for the clouds", () => {
  const clouds = (n: Recorded, plan: Body) => {
    const ended = { reason: "subs_failing", at: T - 60, message: "Ended", saved: false, track_on: false };
    Object.assign(n.imaging["run"] as Body, { state: "ended", ended, subs: { stacked: 0, dropped: {} } });
    n.imaging["stack"] = null;
    n.session["track"] = { wanted: false, state: "off" };
    n.session["mount"] = { ...(n.session["mount"] as Body), moving: false };
    Object.assign(plan, { state: "paused", current: null, next: { at: T + 900 } });
    Object.assign((plan["items"] as Body[])[0]!, { stacked_subs: 0, runs: 2, failures: 2 });
  };

  it("lends the camera for focusing, and goes on by itself after that", async () => {
    const { at, kept } = await under(clouds);
    expect(headline()).toBe("Nothing saved, twice in a row");
    const { imaging } = night("found");
    at.answer["POST /api/imaging/focus"] = () => {
      at.now.imaging["focus"] = imaging["focus"];
      return at.now.imaging;
    };
    at.answer["DELETE /api/imaging/focus"] = () => {
      at.now.imaging["focus"] = { unit: "px", record: { tonight: { value: 3, at: T } } };
      return at.now.imaging;
    };
    const small = document.querySelector<HTMLElement>(".others")!;
    await press(within(small).getByRole("button", { name: "Focus" }));
    // It photographs nothing just now, so there is nothing to ask about.
    await waitFor(() => expect(at.told.at(-1)).toBe('POST /api/imaging/focus {"star":true}'));
    expect(at.told[0]).toBe(STOP);
    expect(kept.plan["state"]).toBe("ended");
    await tap("Carry on with the night");
    await waitFor(() => expect(at.told.at(-1)).toBe(ON));
    await waitFor(() => expect(headline()).toMatch(/^Going on to /));
  });

  /** The camera is lent for focusing, and has a star. Letting go of that takes as long as `end` does. */
  const lent = async (end: (done: () => unknown, at: { down: boolean | "silent" }) => unknown) => {
    const { at } = await under(clouds);
    const { focus } = night("found").imaging;
    at.answer["POST /api/imaging/focus"] = () => Object.assign(at.now.imaging, { focus });
    const done = () =>
      Object.assign(at.now.imaging, { focus: { unit: "px", record: { tonight: { value: 3, at: T } } } });
    at.answer["DELETE /api/imaging/focus"] = () => end(done, at);
    await press(within(document.querySelector<HTMLElement>(".others")!).getByRole("button", { name: "Focus" }));
    await waitFor(() => expect(at.told.at(-1)).toBe('POST /api/imaging/focus {"star":true}'));
    await tap("Carry on with the night");
    await waitFor(() => expect(at.told.at(-1)).toBe("DELETE /api/imaging/focus"));
    return at;
  };

  it("goes on by itself as well where the telescope was out of reach as the last look ended", async () => {
    const at = await lent((_, at) => {
      at.down = true;
      throw new TypeError("Failed to fetch");
    });
    await waitFor(() => expect(headline()).toMatch(/reach/), { timeout: 9000 });
    expect(at.told).not.toContain(ON);
    at.now.imaging["focus"] = { unit: "px", record: { tonight: { value: 3, at: T } } };
    at.down = false;
    await waitFor(() => expect(at.told.at(-1)).toBe(ON), { timeout: 9000 });
  });

  it("does not go on once Stop was pressed during the last look", async () => {
    let ends = () => {};
    const at = await lent((done) => new Promise((then) => (ends = () => then(done()))));
    at.answer["POST /api/stop"] = () => ({ stopped: true, acknowledged: true });
    // The telescope moves by itself after it, so the button is Stop already.
    expect(line()).toMatch(/Then the night goes on\.$/);
    await press(stop()!);
    await waitFor(() => expect(stop()).toBeNull());
    expect(line()).not.toMatch(/goes on/);
    await act(async () => ends());
    await later(1500);
    expect(at.told).not.toContain(ON);
    // It goes on once somebody says so.
    await tap("Carry on with the night");
    await waitFor(() => expect(at.told.at(-1)).toBe(ON));
  });

  it("waits for whoever held it up when somebody else has let go of the focuser", async () => {
    const { at } = await under(clouds);
    const { focus } = night("found").imaging;
    at.answer["POST /api/imaging/focus"] = () => Object.assign(at.now.imaging, { focus });
    await press(within(document.querySelector<HTMLElement>(".others")!).getByRole("button", { name: "Focus" }));
    await waitFor(() => expect(at.told.at(-1)).toBe('POST /api/imaging/focus {"star":true}'));
    await passes(at, 60, (n) => {
      n.imaging["focus"] = { unit: "px", record: { tonight: { value: 3, at: T } } };
    });
    await waitFor(() => expect(headline()).toBe("Tonight's list is waiting"));
    // Once something else has been photographed instead, nobody goes back to it by focusing.
    await passes(at, 600, (n) => {
      Object.assign(n.imaging["run"] as Body, { id: "other", by: "page", started_at: n.session.time - 300 });
    });
    await waitFor(() => expect(headline()).not.toBe("Tonight's list is waiting"));
    expect(screen.queryByRole("button", { name: "Carry on with the night" })).toBeNull();
  });

  it("goes on with the one that has had its time and no picture", async () => {
    const { at } = await under((n, plan) => {
      clouds(n, plan);
      const ended = { reason: "stopped", at: T - 60, message: "Stopped", rested: false };
      const [first, second] = plan["items"] as Body[];
      Object.assign(first!, { done: true, saved_runs: [] });
      Object.assign(second!, { ...SAVED, done: true, stacked_subs: 90, stacked_s: 1800 });
      Object.assign(plan, { state: "ended", next: null, ended, expected: [] });
    });
    // The console calls it done, and would begin nothing. So it goes on a list of its own, and on that one's page.
    await tap("Carry on with the night");
    await waitFor(() => expect(location.hash).toBe("#night"));
    expect(at.told).toEqual([]);
    expect(document.querySelectorAll(".turn")).toHaveLength(1);
    await tap(/^(Start|Carry on with) the night$/);
    await waitFor(() => expect(at.told.at(-1)).toMatch(/^POST \/api\/imaging\/plan\/start/));
    const [list] = at.told.filter((t) => t.startsWith("PUT /api/imaging/plan {")).slice(-1) as [string];
    expect((JSON.parse(list.slice(list.indexOf("{"))) as { items: Body[] }).items.map((i) => i["target"])).toEqual([
      "M42",
    ]);
  });

  it("has nothing to go on with once all that is left of it is too low", async () => {
    await under((n, plan) => {
      clouds(n, plan);
      const ended = { reason: "stopped", at: T - 60, message: "Stopped", rested: false };
      Object.assign(plan, { state: "ended", next: null, ended, expected: [] });
    });
    expect(screen.queryByRole("button", { name: "Carry on with the night" })).toBeNull();
    expect(button("Choose a target")).toBeTruthy();
  });

  it("does not go on by itself when that is broken off, for the cover may still have to come off", async () => {
    const { at, kept } = await under(clouds);
    // No star yet, only a ring.
    const { aid, ...focus } = night("found").imaging["focus"] as { aid: Body };
    at.answer["POST /api/imaging/focus"] = () =>
      Object.assign(at.now.imaging, { focus: { ...focus, aid: { ...aid, stage: "coarse", star: null } } });
    at.answer["DELETE /api/imaging/focus"] = () => Object.assign(at.now.imaging, { focus: { unit: "px", record: {} } });
    const small = () => within(document.querySelector<HTMLElement>(".others")!);
    await press(small().getByRole("button", { name: "Focus" }));
    await waitFor(() => expect(at.told.at(-1)).toBe('POST /api/imaging/focus {"star":true}'));
    await press(small().getByRole("button", { name: "Stop focusing" }));
    await waitFor(() => expect(at.told.at(-1)).toBe("DELETE /api/imaging/focus"));
    await later(500);
    expect(at.told.at(-1)).toBe("DELETE /api/imaging/focus");
    expect(kept.plan["state"]).toBe("ended");
    // It goes on once somebody says so.
    await tap("Carry on with the night");
    await waitFor(() => expect(at.told.at(-1)).toBe(ON));
  });

  // Its stars have gone soft since it began, and the page says so.
  const soft = (n: Recorded) => {
    Object.assign(n.imaging["run"] as Body, { focus: { verdict: "good", reading: 3, unit: "px" } });
    Object.assign(n.imaging["focus"] as Body, { arcsec_per_px: 1 });
    Object.assign(n.imaging["stack"] as Body, { focus_median_arcsec: 6 });
  };
  it.each([
    ["under the picture", ""],
    ["on the step Focus", "#focus"],
  ])("stays on its target for that, asked for %s, although a list lets go of it at its end", async (_, hash) => {
    const { at } = await under(soft, hash);
    at.answer["POST /api/track"] = () => {
      at.now.session["track"] = { wanted: true, state: "tracking", target: at.now.session["target"] };
      return at.now.session;
    };
    const small = () => document.querySelector<HTMLElement>(".others")!;
    await press(within(small()).getByRole("button", { name: "Focus again" }));
    // The question's own button says the same as the one that has asked it.
    const asked = document.querySelector<HTMLElement>(".over")!;
    expect(asked.textContent).toContain("is kept. After that the night goes on.");
    await press(within(asked).getByRole("button", { name: "Focus again" }));
    await waitFor(() => expect(at.told.at(-1)).toBe('POST /api/imaging/focus {"star":true}'));
    expect(at.told).toEqual([STOP, 'POST /api/track {"on":true}', 'POST /api/imaging/focus {"star":true}']);
  });

  it("shows the step Focus the way back to itself, and there its last photo until the next is in", async () => {
    const frame = (id: number, state: string) => ({
      id,
      state,
      purpose: "sub",
      exposure_ms: 20_000,
      width: 1236,
      height: 822,
      start: T + id,
      requested_at: T + id,
      ...(state === "saved" && { preview: `/api/imaging/frames/${id}/preview.jpg` }),
    });
    const { at } = await under((n) => {
      n.imaging["frame"] = frame(1, "saved");
      // None of them is good enough yet.
      n.imaging["stack"] = null;
    }, "#focus");
    const photos = () => screen.queryAllByRole("img", { name: "The camera's last photo" }).length;
    expect(photos()).toBe(1);
    await passes(at, 5, (n) => (n.imaging["frame"] = frame(2, "exposing")));
    expect(photos()).toBe(1);
    // It stays there just as well, once the one has faded into the other.
    await tap("Back to M42");
    expect(photos()).toBeGreaterThan(0);
    await waitFor(() => expect(photos()).toBe(1));
    expect(at.told).toEqual([]);
  });
});

describe("the telescope at the end of a night's list", () => {
  it("is left where it is, asked for on the way", async () => {
    const { at } = await under();
    // In the row of Change, where a long list never cuts it off.
    const last = button("Change").parentElement!.querySelector<HTMLElement>(".setting")!;
    expect(listed()).toHaveLength(2);
    expect(last.textContent).toBe("At the endPut it awayLeave it");
    await press(within(last).getByRole("button", { name: "Leave it" }));
    expect(at.told).toEqual(['PUT /api/imaging/plan/rest_at_end {"rest_at_end":false}']);
    await waitFor(() => expect(button("Leave it").getAttribute("aria-pressed")).toBe("true"));
  });

  it("is on its way already, and nothing can be changed about that", async () => {
    await under((n, plan) => {
      const ended = { reason: "duration_limit", at: T - 60, message: "Finished", saved: true, track_on: false };
      Object.assign(n.imaging["run"] as Body, { state: "ended", ended });
      n.session["track"] = { wanted: false, state: "off" };
      n.session["goto"] = { state: "slewing", target_id: "parked", destination: { alt_deg: 5, az_deg: 0 } };
      Object.assign(plan, { state: "resting", current: null, expected: [] });
    });
    await waitFor(() => expect(headline()).toBe("Putting the telescope away"));
    expect(screen.queryByRole("group", { name: "At the end" })).toBeNull();
  });
});

describe("the camera's cold on a night's list", () => {
  /** It was kept at -10 degrees, and then somebody pushed the telescope, which switches the cooler off as well. */
  const pushed = (n: Recorded, plan: Body) => {
    const ended = { reason: "pushed_away", at: T - 60, message: "Ended", saved: true, track_on: false };
    Object.assign(n.imaging["run"] as Body, { state: "ended", ended });
    Object.assign(n.imaging["settings"] as Body, { cooler_on: false, set_temp_c: -10 });
    Object.assign(n.imaging["status"] as Body, { temp_c: 3, set_temp_c: null, cooler_power: 0 });
    n.session["track"] = { wanted: false, state: "off" };
    n.session["mount"] = { ...(n.session["mount"] as Body), moving: false };
    Object.assign((plan["items"] as Body[])[0]!, SAVED);
    Object.assign(plan, { state: "ended", current: null, ended: { ...ended, rested: false } });
  };

  it("is left to the console, which has the camera as it was for the list, and said", async () => {
    // This phone was open during another photograph, before the console was started again.
    const { at } = await under((n, plan) => {
      pushed(n, plan);
      const { model } = n.imaging["camera"] as { model: string };
      localStorage.setItem("finder.last", JSON.stringify({ of: "a", exposure_ms: 500, gain: 90, camera: model }));
      localStorage.setItem("finder.cooled", JSON.stringify({ at: T - 600, to: -10 }));
      Object.assign(n.imaging["settings"] as Body, { exposure_ms: 1000 });
      Object.assign(n.imaging, { run: undefined, stack: undefined });
    });
    await tap("Carry on with the night");
    await waitFor(() => expect(at.told).toContain(ON));
    expect(at.told.filter((t) => t.startsWith("PUT /api/imaging/settings"))).toEqual([]);
    await passes(at, 2, (n) => {
      Object.assign(n.imaging["settings"] as Body, { cooler_on: true });
      Object.assign(n.imaging["status"] as Body, { set_temp_c: -10 });
    });
    await waitFor(() => expect(screen.getByText("Cooling again: 3 °C, going to −10 °C.")).toBeTruthy());
  });

  it("isn't, where the camera was not cold tonight", async () => {
    const { at } = await under(pushed);
    await tap("Carry on with the night");
    await waitFor(() => expect(at.told).toContain(ON));
    expect(at.told.some((t) => t.includes("cooler_on"))).toBe(false);
  });
});

describe("the picture between two targets of a night's list", () => {
  it("is of the very one it goes back to, where that was only held up", async () => {
    const { at, kept } = await under();
    await passes(at, 20, (n) => {
      const { run, stack } = n.imaging as { run: Body; stack: Body };
      const ended = { reason: "stopped", at: T + 10, message: "Stopped", saved: true, track_on: true };
      Object.assign(run, { state: "ended", ended });
      stack["state"] = "ended";
      Object.assign((kept.plan["items"] as Body[])[0]!, SAVED);
      Object.assign(kept.plan, { current: null });
    });
    await waitFor(() => expect(headline()).toBe("Going back to M42"));
    expect(screen.getByText("Orion Nebula, M42, so far")).toBeTruthy();
  });

  it("is the one just finished, by its own name, until the next one's first photo", async () => {
    const { at, kept } = await under();
    const M42 = () => screen.queryByRole("img", { name: "M42, just finished" });
    expect(M42()).toBeNull();
    await passes(at, 20, (n) => {
      const { run, stack } = n.imaging as { run: Body; stack: Body };
      stack["state"] = "ended";
      const target = { id: "NGC 3031", name: "M81", ra_deg: 148.9, dec_deg: 69.07 };
      const { stacking_since: _, limit_at: __, folder: ___, ...before } = run;
      const next = { id: "r2", state: "slewing", target, started_at: T + 10, subs: { stacked: 0, dropped: {} } };
      n.imaging["run"] = { ...before, ...next };
      n.session["target"] = { ...(n.session["target"] as Body), ...target, messier: "M81", common_names: [] };
      n.session["goto"] = { state: "slewing", target_id: target.id, destination: { alt_deg: 40, az_deg: 20 } };
      Object.assign((kept.plan["items"] as Body[])[0]!, { ...SAVED, done: true, stacked_s: 2 * H });
      Object.assign(kept.plan, { current: { item: 1, target: "M81", run: "r2" } });
    });
    await waitFor(() => expect(headline()).toBe("Moving to M81"));
    expect(M42()).not.toBeNull();
    expect(screen.getByText("Orion Nebula, M42, just finished")).toBeTruthy();
    expect(stop()).not.toBeNull();
    // Its first photo is in.
    await passes(at, 60, (n) => {
      Object.assign(n.imaging["run"] as Body, { state: "first_frame" });
      const photo = { start: T + 60, preview: "/api/imaging/frames/22/preview.jpg" };
      n.imaging["frame"] = { ...(n.imaging["frame"] as Body), ...photo };
      n.session["goto"] = { state: "done", target_id: "NGC 3031" };
    });
    await waitFor(() => expect(headline()).toBe("Taking a first photo"));
    await waitFor(() => expect(M42()).toBeNull());
  });
});

describe("a list that waits", () => {
  it("has the wide button of the page to choose on, until another target is tapped", async () => {
    const { at } = await under((n, plan) => {
      n.imaging["run"] = null;
      n.imaging["stack"] = null;
      n.session["track"] = { wanted: false, state: "off" };
      Object.assign(plan, { state: "ready", current: null });
      for (const i of plan["items"] as Body[]) Object.assign(i, { stacked_s: 0, stacked_subs: 0, runs: 0 });
    }, "#choose");
    await waitFor(() => expect(headline()).toBe("Tonight: M42, M81"));
    // None of the targets under it is picked, and there is one way to the list.
    expect(document.querySelector('.row[aria-current="true"]')).toBeNull();
    expect(screen.queryByRole("button", { name: "Pick several" })).toBeNull();
    await press(row(/^Heart Nebula/));
    expect(button("Choose IC 1805")).toBeTruthy();
    expect(button("Tonight: M42, M81")).toBeTruthy();
    await tap("Tonight: M42, M81");
    expect(headline()).toMatch(/^2 targets, until \d/);
    expect(at.told).toEqual([]);
  });

  it("is one tap further on where it is the one that was just ended", async () => {
    const { at } = await under();
    await tap("End the night");
    await tap("End it and leave the telescope here");
    await waitFor(() => expect(headline()).toBe("You ended the night"));
    expect(button("Choose a target")).toBeTruthy();
    expect(button("Carry on with the night")).toBeTruthy();
    await tap("Choose a target");
    await toList("M42, M81");
    expect(button("Carry on with the night")).toBeTruthy();
    expect(at.told).toEqual([STOP]);
  });
});
