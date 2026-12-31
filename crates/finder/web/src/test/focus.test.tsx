// Focusing the camera, on the whole page. What a photo shows is told to the page here, for there are no pictures to
// read, and the console's side of it goes on for as long as it does with a real one.
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { button, fresh, headline, night, open, poke, stop, type Body } from "./page";

fresh();
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const line = () => document.querySelector("header.say p")?.textContent;
const said = () => `${headline()}: ${line() ?? ""}`;
const photo = () => document.querySelector(".window .layer:not([data-gone]) .photo")?.getAttribute("aria-label");
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

const STOPPED = { ended_reason: "stopped" };

/** The telescope is at a target and follows it, and goes to another one in three seconds. */
function sky(name: string): [session: () => Body, answer: Record<string, (body: Body) => unknown>] {
  const there = night("there").session as unknown as Record<"target" | "goto" | "track", Body>;
  const named = (id: string) => ({ ...there.target, id: id.replace("1d N", "60' N"), messier: null });
  let target = named(name);
  let move: Body = { ...there.goto, target_id: target.id };
  let track: Body = { ...there.track, target };
  const session = () => ({ target, goto: move, track, goto_refusal: null });
  return [
    session,
    {
      "PUT /api/session": (body) => void (target = named(String(body["target"]))),
      "POST /api/goto": () => {
        const mine = (move = { ...move, state: "slewing", correction: 0, target_id: target.id });
        track = { ...track, wanted: false };
        setTimeout(() => {
          if (move !== mine) return;
          [move, track] = [
            { ...mine, state: "done" },
            // Once it has arrived it holds still.
            { ...track, state: "tracking", readout: { ...(track["readout"] as Body), distance_arcsec: 3 } },
          ];
        }, 3000);
      },
      "POST /api/track": () => (track = { ...track, wanted: true, state: "armed", target }),
      "POST /api/stop": () => {
        if (move["state"] === "slewing") move = { ...move, state: "halted", reason: "the observer stopped it" };
        track = { ...track, wanted: false, state: "off" };
      },
    },
  ];
}

/**
 * Somebody at the start of the night, with the sky held, on the focus screen or wherever else the page is opened. On the
 * camera's first night there is nothing to compare its focus with.
 */
async function outside({ at: hash = "", lookMs = 6000, on = "", firstNight = false } = {}) {
  vi.useFakeTimers();
  history.replaceState(null, "", `/${hash}`);
  const first = night("nextNight", (n) => {
    n.session["track"] = { wanted: true, state: "tracking", target: { id: "here", ra_deg: 40, dec_deg: 30 } };
    const step = (n.setup as { steps: Body[] }).steps.find((s) => s["id"] === "imaging_focus")!;
    if (firstNight) Object.assign(step, { state: "not_done", reason: step["unavailable"], kept: undefined });
  });
  const [began, T] = [Date.now(), first.session.time];
  const now = () => T + (Date.now() - began) / 1000;
  let [aid, frame, leave] = [null as Body | null, 0, () => {}];
  // What it has read goes on record.
  const record = () => (aid?.["median"] != null ? { tonight: { ...(aid["median"] as Body), at: aid["since"] } } : {});
  const view = () => ({ ...first.imaging, focus: { unit: "px", record: record(), ...(aid && { aid }) } });
  const begin = (exposure_ms: number) =>
    (aid = { state: "finding", check: false, stage: "rough", since: now(), exposure_ms, readings: 0, history: [] });
  const [stands, moves] = on === "" ? [() => ({}), {}] : sky(on);
  const session = () => ({ ...first.session, ...stands(), time: now() });
  const told = (order: string) =>
    JSON.parse(
      at.told
        .filter((t) => t.startsWith(order))
        .at(-1)!
        .slice(order.length) || "{}",
    ) as Body;
  const at = await open(first, {
    answer: {
      "/api/session": session,
      ...Object.fromEntries(
        Object.entries(moves).map(([order, take]) => [order, () => (take(told(order)), session())] as const),
      ),
      "/api/imaging": view,
      "POST /api/imaging/focus": () => (begin(Number(/exposure_ms":(\d+)/.exec(at.told.at(-1)!)?.[1] ?? 1000)), view()),
      // With a star it is not done before it has looked over the whole field, or is told once more.
      "DELETE /api/imaging/focus": async () => {
        const [end, median] = [
          { state: "ended", stage: undefined, star: undefined },
          { value: 3.1, readings: 5 },
        ];
        if (aid!["field"] === true) leave();
        else if (aid!["stage"] === "fine") {
          aid = { ...aid, field: true, stage: undefined, star: undefined };
          const all = await new Promise<boolean>((then) => {
            leave = () => then(false);
            setTimeout(() => then(true), lookMs);
          });
          aid = { ...aid, ...end, ...(all ? { ended_reason: "done", verdict: "no_record", median } : STOPPED) };
        } else aid = { ...aid, ...end, ...STOPPED };
        return view();
      },
    },
  });
  const page = await import("../console");
  await pass(1000);
  return {
    at,
    orders: () => at.told.filter((t) => t.includes("/api/imaging")),
    begin: async (exposure_ms: number) => (begin(exposure_ms), pass(4000)),
    /** The next photo of the whole field, with a ring in it this wide, or nothing at all. */
    sees: async (width: number | null) => {
      aid = { ...aid, rough_frame: (frame += 1) };
      await pass(400);
      await act(async () => page.noteRing(page.getNight().imaging!.focus!.aid!.since, frame, width));
      await pass(100);
    },
    finds: async (px = 9) => {
      const star = { window: { x: 0, y: 0, width: 256, height: 256 }, x: 128, y: 128, picks: 1, lost: 0, held: 5 };
      const history = [px, px, px, px, px];
      frame += 1;
      aid = {
        ...aid,
        stage: "fine",
        rough_frame: undefined,
        star: { ...star, px, last_px: px, frame_id: frame, history },
      };
      // Its button is new, and takes no press for the first moment.
      await pass(1000);
    },
    /** The star in the next photos, this wide in each. The console goes by the middle of five. */
    turns: async (widths: number[]) => {
      const five = [...(aid!["star"] as { history: number[] }).history];
      for (const px of widths) {
        const star = aid!["star"] as Body & { history: number[] };
        five.push(px);
        const shown = five.slice(-5).sort((a, b) => a - b)[2]!;
        frame += 1;
        aid = { ...aid, star: { ...star, px: shown, last_px: px, frame_id: frame, history: [...star.history, shown] } };
        await pass(1000);
      }
    },
  };
}

describe("photos that show nothing", () => {
  it("get longer by themselves, and the screen stays as it is while it begins again", async () => {
    const { orders, sees, finds } = await outside();
    await poke(button("Start focusing"));
    for (const _ of [1, 2]) await sees(null);
    expect([orders(), headline()]).toEqual([['POST /api/imaging/focus {"star":true}'], "Finding a star"]);
    await sees(null);
    await pass(3000);
    const again = ["DELETE /api/imaging/focus", 'POST /api/imaging/focus {"star":true,"exposure_ms":5000}'];
    expect(orders().slice(1)).toEqual(again);
    // Nothing has come of those yet, and it is the last photo that is still on show.
    expect([said(), photo()]).toEqual([
      "No stars yet: Trying 5 s photos.",
      expect.stringMatching(/^The camera's picture/),
    ]);
    await sees(null);
    expect(said()).toBe("No stars yet: Trying 5 s photos.");
    await finds();
    expect(said()).toBe("Turn the focuser slowly: Faint stars here, so each photo takes 5 s.");
    expect(orders()).toHaveLength(3);
  });

  it("are a second long again when it was only the cover, without a last look at anything", async () => {
    const { orders, sees, finds } = await outside();
    await poke(button("Start focusing"));
    for (const _ of [1, 2, 3]) await sees(null);
    await pass(2000);
    for (const _ of [1, 2, 3]) await sees(null);
    expect(said()).toBe("Still no stars: Is the cover off?");
    await finds();
    const heard = new Set([said()]);
    for (let t = 0; t < 20; t += 1) {
      await pass(100);
      heard.add(said());
    }
    expect([...heard]).toEqual(["Turn the focuser slowly: Either way. Smaller is sharper."]);
    expect(orders().slice(3)).toEqual([
      "DELETE /api/imaging/focus",
      "DELETE /api/imaging/focus",
      'POST /api/imaging/focus {"star":true}',
    ]);
  });

  it("stay as short as they are once there was a ring", async () => {
    const { orders, sees } = await outside();
    await poke(button("Start focusing"));
    await sees(400);
    for (const _ of [1, 2, 3, 4]) await sees(null);
    expect([headline(), orders()]).toEqual(["Nothing there now", ['POST /api/imaging/focus {"star":true}']]);
  });

  it("stay as they are where somebody else has begun it", async () => {
    const { begin, sees, orders } = await outside();
    await begin(1000);
    for (const _ of [1, 2, 3, 4]) await sees(null);
    expect([said(), orders()]).toEqual(["No stars yet: Is the cover off?", []]);
  });

  it("begin nothing again for somebody who stops it just then", async () => {
    const { at, orders, sees } = await outside();
    await poke(button("Start focusing"));
    const stopped = at.answer["DELETE /api/imaging/focus"]!;
    at.answer["DELETE /api/imaging/focus"] = async () => (
      await new Promise((then) => setTimeout(then, 700)),
      stopped()
    );
    for (const _ of [1, 2, 3]) await sees(null);
    await poke(button("Stop focusing"));
    await pass(5000);
    expect(orders().filter((o) => o.startsWith("POST"))).toHaveLength(1);
    expect(button("Start focusing")).toBeTruthy();
  });
});

describe("somebody who begins it where another page was quicker", () => {
  it("has what they wanted, and hears nothing of that", async () => {
    const { at, begin } = await outside();
    at.answer["POST /api/imaging/focus"] = undefined!;
    at.refuse.push(["/api/imaging/focus", 409, "the focus aid is already running"]);
    await poke(button("Start focusing"));
    await begin(1000);
    expect([headline(), screen.queryByRole("alert")]).toEqual(["Finding a star", null]);
  });
});

describe("the star in front of whoever turns the focuser", () => {
  it("says over its path how wide it was, and not where that would run into the words at the top", async () => {
    const Watch = class {
      observe() {}
      disconnect() {}
    };
    // The height of the picture is as much as jsdom can be told of a layout.
    for (const [high, shown] of [
      [400, true],
      [130, false],
    ] as const) {
      vi.stubGlobal("ResizeObserver", Watch);
      vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(high);
      const { begin, finds, turns } = await outside();
      await begin(1000);
      await finds(31);
      await turns([28, 25, 23, 21, 19, 18, 18]);
      expect([screen.queryByText("31.0 px") != null, screen.queryByText(/^Best so far/) != null]).toEqual([
        shown,
        true,
      ]);
      cleanup();
      vi.useRealTimers();
    }
  });
});

describe("letting go of the focuser", () => {
  it("is told once only, for a second time would end the last look with nothing to show for it", async () => {
    const { orders, sees, finds } = await outside();
    await poke(button("Start focusing"));
    for (const _ of [1, 2, 3]) await sees(null);
    await pass(2000);
    for (const _ of [1, 2, 3]) await sees(null);
    // The page is just about to begin again with shorter photos, and has said so.
    await finds();
    await poke(button("Done"));
    await pass(3000);
    expect(headline()).toBe("One last look over the whole field");
    await pass(4000);
    expect(line()).toMatch(/3\.1 px/);
    expect(orders().slice(3)).toEqual(["DELETE /api/imaging/focus"]);
  });

  it("says what the camera still does, and then what it came to", async () => {
    const { finds } = await outside();
    await poke(button("Start focusing"));
    await finds(3);
    await poke(button("Done"));
    expect(said()).toBe("One last look over the whole field: About 10 s.");
    await pass(4000);
    expect(said()).toBe("One last look over the whole field: About 5 s.");
    await pass(3000);
    expect(line()).toMatch(/3\.1 px/);
  });

  it("asks whether the star was still shrinking, but nobody who has just been told that it is in focus", async () => {
    const down = [8, 7, 6, 5, 4, 3.2, 3.1];
    // Past the best for two photos only, which is too quick for the console.
    const [half, whole] = [down, [...down, 4.4, 4.5, 3.2, 3.1, 3.1]];
    for (const [widths, before, after] of [
      [half, /^Keep going/, /^Stars are 3\.1 px across: .* Were they still shrinking\?/],
      [whole, /^In focus/, /^In focus: 3\.1 px across\.$/],
    ] as const) {
      const { finds, turns } = await outside({ firstNight: true });
      await poke(button("Start focusing"));
      await finds(9);
      await turns([...widths]);
      expect(said()).toMatch(before);
      await poke(button("Done"));
      await pass(7000);
      expect(said()).toMatch(after);
      cleanup();
      vi.useRealTimers();
    }
  });

  it("is waited for before the telescope goes anywhere, for longer than for any other order", async () => {
    const { at, begin, finds } = await outside({ at: "#choose/M42", lookMs: 100_000 });
    await begin(5000);
    await finds(3);
    await poke(button(/^Photograph M42/));
    expect([said(), stop()]).toEqual(["One last look over the whole field: About 30 s.", expect.anything()]);
    await pass(98_000);
    expect(said()).toBe("One last look over the whole field: It takes a few more photos.");
    expect(at.told).toEqual(["DELETE /api/imaging/focus"]);
    await pass(3000);
    expect(at.told.slice(1).map((t) => t.split(" ").slice(0, 2).join(" "))).toEqual([
      "PUT /api/session",
      "POST /api/imaging/run",
    ]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("leaves another phone where it is while the camera takes its last look", async () => {
    const { at, begin, finds } = await outside({ at: "#choose/M42" });
    await begin(5000);
    await finds(3);
    // Somebody is choosing here. The star is let go of on the other phone.
    void at.answer["DELETE /api/imaging/focus"]!();
    await pass(2000);
    expect(headline()).toBe("Orion Nebula M42");
    await pass(6000);
    expect(headline()).toBe("Orion Nebula M42");
  });

  it("can be all that is done: Stop is for what was to follow", async () => {
    const { at, begin, finds } = await outside({ at: "#choose/M42", lookMs: 30_000 });
    await begin(5000);
    await finds(3);
    await poke(button(/^Photograph M42/));
    await pass(5000);
    await poke(stop()!);
    await pass(27_000);
    expect(at.told).toEqual(["DELETE /api/imaging/focus", "POST /api/stop"]);
  });
});

describe("on a bright nebula", () => {
  /** What was asked of the telescope, without where: [order, what]. */
  const asked = (told: string[]) => told.map((t) => t.replace(/^\w+ \/api\//, ""));

  it("goes beside it at one press, focuses there by itself, and back to it as it was framed at another", async () => {
    const { at, finds } = await outside({ on: "M42 6.2' W 2.1' N" });
    await poke(button("Focus beside it"));
    await pass(1000);
    expect([headline(), stop()]).toEqual(["Moving to the place beside M42", expect.anything()]);
    await pass(4000);
    expect(headline()).toBe("Finding a star");
    await finds(3);
    await poke(button("Done"));
    await pass(7000);
    expect(said()).toBe("In focus: 3.1 px across.");
    await poke(button("Back to M42"));
    await pass(5000);
    expect(headline()).toBe("M42, as you framed it");
    await pass(3000);
    expect(asked(at.told)).toEqual([
      'session {"target":"M42 1d N"}',
      "goto",
      'track {"on":true}',
      'imaging/focus {"star":true}',
      "imaging/focus",
      `session {"target":"M42 6.2' W 2.1' N"}`,
      "goto",
      'track {"on":true}',
      // The viewfinder is up, and wants to see it as soon as it has taken hold.
      "imaging/frame",
    ]);
  });

  it("begins nothing by itself for somebody who has stopped it on the way, or gone on to something else", async () => {
    for (const change of [() => poke(stop()!), () => poke(button("Choose"))]) {
      const { at } = await outside({ on: "M42" });
      await poke(button("Focus beside it"));
      await pass(1000);
      await change();
      await pass(6000);
      expect(at.told.filter((t) => t.includes("focus"))).toEqual([]);
      cleanup();
      vi.useRealTimers();
    }
  });

  it("has its old target back where the telescope can't go there", async () => {
    const { at } = await outside({ on: "M42" });
    at.refuse.push(["/api/goto", 409, "the finder has not matched the stars yet"]);
    await poke(button("Focus beside it"));
    await pass(1000);
    expect(screen.getByRole("alert").textContent).toMatch(/has not matched the stars/);
    expect(asked(at.told)).toEqual(['session {"target":"M42 1d N"}', "goto", 'session {"target":"M42"}']);
    expect(button("Focus beside it")).toBeTruthy();
  });
});
