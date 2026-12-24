// A night of several targets, put together, started and ended from the page.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlanRequestItem } from "../api";
import { button, fresh, headline, later, more, night, open, passes, poke, press, tap, toList, type Body } from "./page";

fresh();
beforeEach(() => vi.stubGlobal("scrollTo", () => {}));

const H = 3600;
/** 8:55 PM on a December evening in the middle of the United States: M42 is up till four, M81 till dawn. */
const T = Date.UTC(2026, 11, 23, 1, 35) / 1000;
const evening = (at = T) =>
  night("focused", (n) => {
    n.session.time = at;
    n.session["site"] = { lat_deg: 35, lon_deg: -75 };
    n.imaging["run"] = null;
    n.imaging["focus"] = { unit: "px", aid: undefined, record: { tonight: { value: 3, at } } };
    for (const step of (n.setup as { steps: Body[] }).steps)
      if (["equipment", "first_solve", "imaging_focus"].includes(String(step["id"]))) step["state"] = "done";
  });

/** A console that keeps a night plan the way the real one does: in the order asked for, four minutes to get to each. */
function planner(at: Awaited<ReturnType<typeof open>>) {
  const kept = { plan: null as Body | null, asked: [] as PlanRequestItem[] };
  const view = (items: PlanRequestItem[]): Body | null => {
    if (items.length === 0) return null;
    let from = at.now.session.time;
    const runs = items.map((it, item) => {
      const start = from;
      const seconds = "duration_s" in it ? it.duration_s! : 2 * H;
      from += 240 + seconds;
      return { item, start, stacking_from: start + 240, end: from, until: "duration_s" in it ? "share" : "set" };
    });
    return {
      state: "ready",
      by: "page",
      items: items.map((it, i) => ({
        ...it,
        name: it.target,
        expected_s: runs[i]!.end - runs[i]!.stacking_from,
        short: false,
        stacked_s: 0,
        stacked_subs: 0,
        runs: 0,
        failures: 0,
        saved_runs: [],
        done: false,
      })),
      expected: runs,
      rest_at_end: kept.plan?.["rest_at_end"] ?? true,
      disk: { need_bytes: 9e9, free_bytes: 9e11 },
      message: "",
      alerts: [],
    };
  };
  const orders = {
    "/api/imaging/plan": () => kept.plan,
    "PUT /api/imaging/plan": () => {
      const said = at.told.at(-1)!;
      kept.asked = (JSON.parse(said.slice(said.indexOf("{"))) as { items: PlanRequestItem[] }).items;
      return (kept.plan = view(kept.asked));
    },
    "PUT /api/imaging/plan/rest_at_end": () =>
      (kept.plan = { ...kept.plan, rest_at_end: at.told.at(-1)!.includes("true") }),
    "POST /api/imaging/plan/start": () => (kept.plan = { ...kept.plan, state: "running", current: { item: 0 } }),
  };
  Object.assign(at.answer, orders);
  return kept;
}

/** What the console still has of the evening before: all of it done at dawn. */
const lastNight = (): Body => {
  const had = (target: string, duration_s: number): Body => ({
    target,
    name: target,
    duration_s,
    keep_subs: true,
    expected_s: duration_s,
    short: false,
    stacked_s: duration_s,
    stacked_subs: duration_s / 20,
    runs: 1,
    failures: 0,
    saved_runs: ["2026-12-22T01-00-00Z-x"],
    done: true,
  });
  return {
    state: "ended",
    by: "page",
    items: [had("M42", 2 * H), had("M81", 1.5 * H)],
    expected: [],
    current: null,
    ended: { reason: "done", at: T - 15 * H, message: "", rested: true },
    night: { sunset: T - 26 * H, start: T - 25 * H, end: T - 14 * H, sunrise: T - 13 * H },
    rest_at_end: true,
    disk: { need_bytes: null, free_bytes: 9e11 },
    message: "",
    alerts: [],
  };
};

const asked = (kept: ReturnType<typeof planner>) =>
  kept.asked.map((i) => [i.target, "duration_s" in i ? i.duration_s! / H : "until it sets"]);
const row = (name: RegExp) => screen.getByRole("button", { name });

async function picked(...names: RegExp[]) {
  const at = await open(evening());
  const kept = planner(at);
  await waitFor(() => expect(row(/^Orion Nebula/)).toBeTruthy());
  await tap("Pick several");
  for (const name of names) await press(row(name));
  return { at, kept };
}

describe("another target, asked for on the page of the first", () => {
  const line = () => document.querySelector("header.say p:not([aria-hidden])")?.textContent;
  const back = () =>
    act(async () => {
      const there = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
      history.back();
      await there;
    });
  const onM42 = async () => {
    planner(await open(evening()));
    await waitFor(() => expect(row(/^Orion Nebula/)).toBeTruthy());
    await press(row(/^Orion Nebula/));
    await tap(/^Choose M42/);
  };

  it("makes no list for somebody who has only had a look at what else there is", async () => {
    await onM42();
    // The last of its lengths has no hour that somebody has picked, so it is said what comes then.
    await press([...document.querySelectorAll<HTMLElement>(".lengths button")].at(-1)!);
    const before = line();
    expect(before).toMatch(/^Then it /);
    await tap("Add another");
    expect(headline()).toBe("M42, and what else?");
    expect(row(/^Orion Nebula/).getAttribute("aria-pressed")).toBe("true");
    await back();
    // It is photographed as if nobody had asked.
    expect([headline(), line()]).toEqual(["Orion Nebula M42", before]);
    expect(button("Add another")).toBeTruthy();
    expect(localStorage.getItem("finder.list")).toBeNull();
  });

  it("makes one of the two as soon as there is another", async () => {
    await onM42();
    await tap("Add another");
    await press(row(/^Heart Nebula/));
    expect(headline()).toBe("2 targets tonight");
    expect(row(/^Orion Nebula/).getAttribute("aria-pressed")).toBe("true");
  });

  it("has nothing ticked any more once the first is taken off", async () => {
    await onM42();
    await tap("Add another");
    await press(row(/^Orion Nebula/));
    expect(row(/^Orion Nebula/).getAttribute("aria-pressed")).toBe("false");
    await press(row(/^Heart Nebula/));
    expect(headline()).toBe("IC 1805, and what else?");
  });
});

describe("a night of several targets", () => {
  it("is picked from the list with a tap for each, and shared out", async () => {
    const { at, kept } = await picked(/^Orion Nebula/, /^Heart Nebula/);
    expect(row(/^Orion Nebula/).getAttribute("aria-pressed")).toBe("true");
    expect(headline()).toBe("2 targets tonight");
    // A second tap takes one off again. Nothing has gone to the console yet.
    await press(row(/^Heart Nebula/));
    expect(headline()).toBe("M42, and what else?");
    await press(row(/^Heart Nebula/));
    expect(at.told).toEqual([]);
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    // M42 is low first, so it goes first; the other has the rest of the night.
    expect(asked(kept)).toEqual([
      ["M42", expect.any(Number)],
      ["IC 1805", "until it sets"],
    ]);
    expect(headline()).toMatch(/^2 targets, until \d/);
  });

  it("starts with one button, and the page is on it from then on", async () => {
    const { at, kept } = await picked(/^Orion Nebula/, /^Heart Nebula/);
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    await tap("Start the night");
    await waitFor(() => expect(at.told.at(-1)).toBe("POST /api/imaging/plan/start"));
    await waitFor(() => expect(button("End the night")).toBeTruthy());
    // The list has done its work: nothing of it is left on this phone to be put together again.
    expect(localStorage.getItem("finder.list")).toBeNull();
  });

  it("waits for a photo that is still on its way: begun in the middle of one, the night would end at once", async () => {
    const { at, kept } = await picked(/^Orion Nebula/);
    await tap("Plan 1 target");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    const frame = { id: 90, state: "exposing", purpose: "frame", exposure_ms: 5000, requested_at: at.now.session.time };
    at.now.imaging["frame"] = frame;
    await tap("Start the night");
    await later(700);
    expect(at.told).not.toContain("POST /api/imaging/plan/start");
    at.now.imaging["frame"] = { ...frame, state: "saved" };
    await waitFor(() => expect(at.told.at(-1)).toBe("POST /api/imaging/plan/start"));
  });

  it("goes on where a photograph on it can't check its focus, without a word from anybody", async () => {
    const { at, kept } = await picked(/^Orion Nebula/, /^Heart Nebula/);
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    await tap("Start the night");
    await waitFor(() => expect(button("End the night")).toBeTruthy());
    const run = night("runFocusPause").imaging["run"] as Body;
    const few = { verdict: "unmeasurable", unit: "px" };
    at.now.imaging["run"] = { ...run, by: "plan", started_at: T, pause_ends_at: T + 880, focus: few, message: "" };
    await waitFor(() => expect(at.told.at(-1)).toBe('POST /api/imaging/run/continue {"anyway":true}'));
  });

  it("gives one of them longer without another word about the others", async () => {
    const { kept } = await picked(/^Orion Nebula/, /^Heart Nebula/);
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.asked).toHaveLength(2));
    const before = asked(kept)[0]![1] as number;
    await press(button("Less time for M42"));
    await waitFor(() => expect(asked(kept)[0]).toEqual(["M42", before - 0.5]));
    await press(button("Less time for M42"));
    await press(button("More time for M42"));
    await waitFor(() => expect(asked(kept)[0]).toEqual(["M42", before - 0.5]));
    expect(asked(kept)[1]).toEqual(["IC 1805", "until it sets"]);
  });

  it("ends on what was pressed last, however quick the presses are", async () => {
    const { at, kept } = await picked(/^Orion Nebula/, /^Heart Nebula/);
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.asked).toHaveLength(2));
    const before = asked(kept);
    // Back where it was before the console has answered the first change.
    await act(async () => {
      fireEvent.click(button("Less time for M42"));
      await Promise.resolve();
      fireEvent.click(button("More time for M42"));
    });
    await later(200);
    expect(asked(kept)).toEqual(before);
    await tap("Start the night");
    await waitFor(() => expect(at.told.at(-1)).toBe("POST /api/imaging/plan/start"));
    expect(asked(kept)).toEqual(before);
  });

  it("says where the telescope puts itself away, which has to be free by then", async () => {
    const { at, kept } = await picked(/^Orion Nebula/, /^Heart Nebula/);
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    const says = () => screen.getByText("At the end").closest(".setting")!.querySelector("small")?.textContent;
    expect(says()).toBeUndefined();
    kept.plan = { ...kept.plan, rest: { alt_deg: 4.8, az_deg: 181 } };
    await passes(at, 30);
    await waitFor(() => expect(says()).toBe("South, 5° up"));
    kept.plan = { ...kept.plan, rest_at_end: false };
    await passes(at, 30);
    await waitFor(() => expect(says()).toBeUndefined());
  });

  it("takes one off with a double tap, and not the next one as well", async () => {
    const { kept } = await picked(/^Orion Nebula/, /^Heart Nebula/);
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    const rows = () => document.querySelectorAll(".turn").length;
    expect(rows()).toBe(2);
    await poke(button("Remove"));
    await waitFor(() => expect(rows()).toBe(1));
    await poke(button("Remove"));
    expect(rows()).toBe(1);
    await later(600);
    await tap("Remove");
    await waitFor(() => expect(rows()).toBe(0));
  });

  it("asks before several are taken off at once", async () => {
    const { at, kept } = await picked(/^Orion Nebula/, /^Heart Nebula/);
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    await tap("Clear the list");
    expect(screen.getByText("Both targets come off it.")).toBeTruthy();
    await tap("Keep it");
    expect(kept.plan).not.toBeNull();
    await tap("Clear the list");
    await tap("Clear it");
    await waitFor(() => expect(kept.plan).toBeNull());
    expect(at.told.at(-1)).toBe('PUT /api/imaging/plan {"items":[]}');
  });

  it("keeps every photo or not, as is said last, whoever made the list", async () => {
    const { at, kept } = await picked(/^Orion Nebula/);
    await tap("Plan 1 target");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    // As if it had been made in the chat: each target with a word of its own on that.
    await more(/^Camera/);
    const every = within(screen.getByRole("group", { name: "Keep every photo" }));
    expect(every.getByRole("button", { name: "Yes" }).getAttribute("aria-pressed")).toBe("true");
    await press(every.getByRole("button", { name: "No" }));
    await waitFor(() => expect(at.told.at(-1)).toContain('"keep_subs":false'));
    expect(every.getByRole("button", { name: "No" }).getAttribute("aria-pressed")).toBe("true");
    await tap("Done");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("gives up the single photos when the disk is too small for them", async () => {
    const { at, kept } = await picked(/^Orion Nebula/);
    await tap("Plan 1 target");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    const small = { need_bytes: 92e9, free_bytes: 60e9 };
    const [get, put] = [at.answer["/api/imaging/plan"]!, at.answer["PUT /api/imaging/plan"]!];
    const tight = (plan: unknown) => {
      const kept_ = (plan as { items: { keep_subs: boolean }[] }).items.some((i) => i.keep_subs);
      return { ...(plan as Body), disk: kept_ ? small : { need_bytes: 1e9, free_bytes: 60e9 } };
    };
    at.answer["/api/imaging/plan"] = () => tight(get());
    at.answer["PUT /api/imaging/plan"] = () => tight(put());
    // Any change brings the console's view of it.
    await press(button("Less time for M42"));
    await waitFor(() => expect(button("Keep only the stacked pictures")).toBeTruthy());
    expect(button("Start anyway")).toBeTruthy();
    await tap("Keep only the stacked pictures");
    await waitFor(() => expect(at.told.at(-1)).toContain('"keep_subs":false'));
    await waitFor(() => expect(button("Start the night")).toBeTruthy());
    // Of this list alone: another night's photos are kept as before.
    expect(localStorage.getItem("finder.keep")).not.toBe("false");
  });

  it("starts only once the telescope has come to rest", async () => {
    const { at, kept } = await picked(/^Orion Nebula/);
    await tap("Plan 1 target");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    // It was on its way somewhere else a moment ago, and rolls on after a Stop.
    const mount = at.now.session["mount"] as Body;
    at.now.session["mount"] = { ...mount, connected: true, moving: true };
    await tap("Start the night");
    await later(1500);
    expect(at.told.filter((t) => t.includes("start"))).toEqual([]);
    at.now.session["mount"] = { ...mount, connected: true, moving: false };
    await waitFor(() => expect(at.told.at(-1)).toBe("POST /api/imaging/plan/start"));
  });

  it("does not start once Stop is pressed while it waits for that", async () => {
    const { at, kept } = await picked(/^Orion Nebula/);
    await tap("Plan 1 target");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    at.now.session["mount"] = { ...(at.now.session["mount"] as Body), connected: true, moving: true };
    await tap("Start the night");
    await tap("Stop the telescope");
    at.now.session["mount"] = { ...(at.now.session["mount"] as Body), moving: false };
    await later(900);
    expect(at.told.filter((t) => t.includes("start"))).toEqual([]);
  });

  it("asks for the same list again once a night has used it up", async () => {
    const { at, kept } = await picked(/^Orion Nebula/);
    await tap("Plan 1 target");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    await tap("Start the night");
    // With one target on its list the night is a photograph of that.
    await waitFor(() => expect(headline()).toBe("Moving to M42"));
    // Ended and cleared in the chat, it is gone from the console, and here it is to be photographed again.
    kept.plan = null;
    await waitFor(() => expect(headline()).not.toBe("Moving to M42"), { timeout: 4000 });
    at.told.length = 0;
    await tap("Choose");
    await tap("Pick several");
    await press(row(/^Orion Nebula/));
    await tap("Plan 1 target");
    await waitFor(() => expect(at.told.join()).toMatch(/^PUT \/api\/imaging\/plan .*"M42"/));
    await tap("Start the night");
    await waitFor(() => expect(at.told.at(-1)).toBe("POST /api/imaging/plan/start"));
  });

  /** As the chat would do it, without a word to this page. */
  const elsewhere = (kept: ReturnType<typeof planner>, name: string) => {
    const items = [...(kept.plan!["items"] as Body[]), { ...(kept.plan!["items"] as Body[])[0]!, target: name, name }];
    kept.plan = { ...kept.plan, items };
  };

  it("shows a list that was changed in the chat a moment ago before it starts it", async () => {
    const { at, kept } = await picked(/^Orion Nebula/, /^Heart Nebula/);
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    elsewhere(kept, "M81");
    await tap("Start the night");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/^Tonight's list was just changed/));
    expect(at.told.filter((t) => t.includes("start"))).toEqual([]);
    expect(row(/^Bode's Galaxy/)).toBeTruthy();
    await tap("Start the night");
    await waitFor(() => expect(at.told.at(-1)).toBe("POST /api/imaging/plan/start"));
  });

  it("never undoes what was added in the chat a moment ago", async () => {
    const { at, kept } = await picked(/^Orion Nebula/, /^Heart Nebula/);
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    const told = at.told.length;
    elsewhere(kept, "M81");
    await press(button("Less time for M42"));
    await waitFor(() => expect(row(/^Bode's Galaxy/)).toBeTruthy());
    expect(at.told).toHaveLength(told);
    // Seen, it can be changed like any other.
    await press(button("Less time for M42"));
    await waitFor(() => expect(kept.asked.map((i) => i.target).sort()).toEqual(["IC 1805", "M42", "M81"]));
  });

  it("is one tap from the targets while something else is being photographed", async () => {
    const at = await open(
      night("runStacking", (n) => {
        n.session.time = T;
        n.session["site"] = { lat_deg: 35, lon_deg: -75 };
        const run = n.imaging["run"] as Body;
        Object.assign(run, {
          stacking_since: T - 60,
          limit_at: T + 3000,
          settings: { ...(run["settings"] as Body), subs: null },
        });
      }),
    );
    planner(at);
    await tap("Choose");
    await tap("Pick several");
    await press(row(/^Heart Nebula/));
    await tap("Plan 1 target");
    await tap("Choose");
    // The photograph has the line above the list.
    expect(screen.queryByRole("button", { name: /^Tonight: / })).toBeNull();
    await tap("Tonight's list");
    expect(headline()).toMatch(/^IC 1805, until/);
  });

  it("goes when the last one is taken off, there and here", async () => {
    const { at, kept } = await picked(/^Orion Nebula/);
    await tap("Plan 1 target");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    await tap("Remove");
    await waitFor(() => expect(kept.plan).toBeNull());
    expect(at.told.at(-1)).toBe('PUT /api/imaging/plan {"items":[]}');
    await waitFor(() => expect(button("Pick several")).toBeTruthy());
  });

  it("says where the telescope is left, and does as it is told", async () => {
    const { at, kept } = await picked(/^Orion Nebula/);
    await tap("Plan 1 target");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    expect(screen.getByText(/Then the telescope puts itself away\./)).toBeTruthy();
    await tap("Leave it");
    expect(at.told.at(-1)).toBe('PUT /api/imaging/plan/rest_at_end {"rest_at_end":false}');
    await waitFor(() => expect(screen.getByText(/cap the tube before sunrise/)).toBeTruthy());
  });

  it("is still there on a page opened again, and on another phone", async () => {
    const { at, kept } = await picked(/^Orion Nebula/, /^Heart Nebula/);
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.asked).toHaveLength(2));
    const told = at.told.length;
    document.body.innerHTML = "";
    localStorage.clear();
    history.replaceState(null, "", "/");
    const plan = structuredClone(kept.plan);
    const other = await open(evening(), { answer: { "/api/imaging/plan": () => plan } });
    await toList("M42, IC 1805");
    expect(headline()).toMatch(/^2 targets, until \d/);
    await later(100);
    // Looking at it changes nothing.
    expect(other.told).toEqual([]);
    expect(at.told).toHaveLength(told);
  });

  it("gives way to a list made in the chat since", async () => {
    const { at, kept } = await picked(/^Orion Nebula/, /^Heart Nebula/);
    await tap("Plan 2 targets");
    await waitFor(() => expect(kept.asked).toHaveLength(2));
    const items = [{ ...(kept.plan!["items"] as Body[])[0]!, target: "M81", name: "M81" }];
    kept.plan = { ...kept.plan, items, expected: [{ ...(kept.plan!["expected"] as Body[])[0]! }] };
    const told = at.told.length;
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => expect(headline()).toMatch(/^M81, until/), { timeout: 4000 });
    expect(at.told).toHaveLength(told);
  });

  it("offers last night's list for tonight, with what of it is not on tonight's yet", async () => {
    const at = await open(evening());
    const kept = planner(at);
    kept.plan = lastNight();
    await waitFor(() => expect(screen.getAllByRole("button", { name: /^Orion Nebula/ })).toBeTruthy());
    await tap("Pick several");
    await waitFor(() => expect(row(/^Last night's list/).textContent).toBe("Last night's listM42 and M81"));
    await press(row(/^Orion Nebula/));
    await press(row(/^Last night's list/));
    await waitFor(() => expect(headline()).toMatch(/^2 targets, until \d/));
    // Each once, and with the time it was given last night.
    await waitFor(() => expect(asked(kept)).toHaveLength(2));
    expect(
      asked(kept)
        .map(([id]) => id)
        .sort(),
    ).toEqual(["M42", "M81"]);
    expect(asked(kept).find(([id]) => id === "M81")).toEqual(["M81", 1.5]);
  });

  it("writes a spot in the sky of last night's list the way people do", async () => {
    const at = await open(evening());
    const kept = planner(at);
    kept.plan = lastNight();
    const spot = "05h33m00.0s -05d03m00s";
    Object.assign((kept.plan["items"] as Body[])[1]!, { target: spot, name: spot });
    await waitFor(() => expect(screen.getAllByRole("button", { name: /^Orion Nebula/ })).toBeTruthy());
    await tap("Pick several");
    await waitFor(() =>
      expect(row(/^Last night's list/).textContent).toBe("Last night's listM42 and 05h\u00a033m, −5°\u00a003′"),
    );
    await press(row(/^Last night's list/));
    // And so does its row on the page of the list, with what changes its time.
    await waitFor(() => expect(headline()).toMatch(/^2 targets, until \d/));
    await press(row(/^05h\u00a033m, −5°\u00a003′/));
    expect(button(/^Minutes for/).getAttribute("aria-label")).toMatch(
      /^Minutes for 05h\u00a033m, −5°\u00a003′: 1 h 30 min\./,
    );
  });

  it("says nothing of a list once all of it is on tonight's, or of one that waits by itself", async () => {
    const at = await open(evening());
    const kept = planner(at);
    kept.plan = lastNight();
    await waitFor(() => expect(screen.getAllByRole("button", { name: /^Orion Nebula/ })).toBeTruthy());
    await tap("Pick several");
    await waitFor(() => expect(row(/^Last night's list/)).toBeTruthy());
    await press(row(/^Orion Nebula/));
    await press(row(/^Bode's Galaxy/));
    expect(screen.queryByRole("button", { name: /^Last night's list/ })).toBeNull();
  });

  it("cannot be started by day, and says when it can", async () => {
    const at = await open(evening(T - 5 * H));
    planner(at);
    await waitFor(() => expect(screen.getAllByRole("button", { name: /^Heart Nebula/ })).toBeTruthy());
    await tap("Pick several");
    await press(row(/^Heart Nebula/));
    await tap("Plan 1 target");
    expect(screen.getByText(/^It can start after sunset, at \d+:\d\d\s[AP]M\.$/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Start the night" })).toBeNull();
  });

  it("says why the console would not have it", async () => {
    const { at, kept } = await picked(/^Orion Nebula/);
    await tap("Plan 1 target");
    await waitFor(() => expect(kept.plan).not.toBeNull());
    at.refuse.push(["/api/imaging/plan/start", 409, "the imaging camera is held by a recording"]);
    await tap("Start the night");
    await waitFor(() => expect(within(document.querySelector("header.say")!).getByRole("alert")).toBeTruthy());
    expect(button("Start the night")).toBeTruthy();
  });
});
