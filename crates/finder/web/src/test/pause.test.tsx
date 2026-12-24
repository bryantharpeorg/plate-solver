// A photograph that can't judge its focus, on the whole page. The console waits a quarter of an hour for an answer.
import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import nights from "./nights.json";
import { button, fresh, headline, night, open, poke, type Body } from "./page";

fresh();
afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(document, "hidden");
});

const line = () => document.querySelector("header.say p")?.textContent;
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const hide = async (hidden: boolean) => {
  Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
  await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
};
const FEW = "Too few stars to check the focus. It goes on.";
const GO_ON = 'POST /api/imaging/run/continue {"anyway":true}';

/**
 * The telescope is on M42 and the camera was focused tonight. The photograph that is begun finds too few stars to check
 * that: at the press of the button `begin`, or on another phone where there is none. The console focuses meanwhile, or
 * whatever else `aid` says of that. It may also find that only `after` some seconds, or be one of a list's.
 */
async function photograph(begin: string | null = "Photograph M42", aid: Body = {}, after = 0, by = "page") {
  vi.useFakeTimers();
  const { run: recorded, focus } = night("runFocusPause").imaging as Record<"run" | "focus", Body>;
  const again = begin === "Try again";
  const first = night(again ? "runEnded" : "runTracking", (n) => {
    n.imaging["run"] = again ? { ...(n.imaging["run"] as Body), subs: { stacked: 0, dropped: {} } } : null;
    for (const s of (n.setup as { steps: Body[] }).steps) if (s["id"] === "imaging_focus") s["state"] = "done";
  });
  const [began, T] = [Date.now(), first.session.time];
  const now = () => T + (Date.now() - began) / 1000;
  const record = { tonight: { value: 4.2, at: T - 3600 } };
  let run = first.imaging["run"] as Body | null;
  const view = () => {
    if (run?.["state"] === "first_frame" && now() > Number(run["started_at"]) + after)
      run = { ...run, state: "focus_pause", pause_ends_at: now() + 900 };
    const waits = run?.["state"] === "focus_pause";
    const on = { ...focus, aid: { ...(focus["aid"] as Body), ...aid } };
    return { ...first.imaging, run, focus: { unit: "px", ...(waits && on), record } };
  };
  const stop = () => {
    const check = { verdict: "unmeasurable", unit: "px" };
    run = {
      ...recorded,
      by,
      state: "focus_pause",
      started_at: now(),
      pause_ends_at: now() + 900,
      focus: check,
      message: "",
      ...(after > 0 && { state: "first_frame", pause_ends_at: undefined }),
    };
    return view();
  };
  if (begin == null) stop();
  const at = await open(first, {
    answer: {
      "/api/session": () => ({ ...first.session, time: now() }),
      "/api/imaging": view,
      "POST /api/imaging/run": stop,
      "POST /api/imaging/run/continue": () => {
        run = { ...run, state: "solving", pause_ends_at: undefined };
        return view();
      },
    },
  });
  await pass(1000);
  if (begin != null) await poke(button(new RegExp(`^${begin}`)));
  await pass(1000);
  // How it was begun is told elsewhere. Here it is about what follows.
  if (begin != null) expect(at.told.splice(0).at(-1)).toMatch(/imaging\/run /);
  return at;
}

describe("a photograph that can't judge its focus", () => {
  it("is told to go on by the phone that began it, once whoever is there has had ten seconds to say otherwise", async () => {
    const at = await photograph();
    expect(line()).toBe(FEW);
    // The console focuses meanwhile, in case somebody wants to. The screen stays with the photograph, and with its button.
    expect(document.querySelector("footer.act")?.textContent).toBe("Cancel");
    await pass(8000);
    expect(at.told).toEqual([]);
    await pass(2000);
    expect(at.told).toEqual([GO_ON]);
    await pass(20_000);
    expect([line(), at.told]).toEqual([FEW, [GO_ON]]);
  });

  it("is told so just as well when it was begun the same way once more", async () => {
    const at = await photograph("Try again");
    await pass(10_000);
    expect(at.told).toEqual([GO_ON]);
  });

  it("is left alone while somebody has the star in front of them", async () => {
    const at = await photograph();
    await poke(button("Focus"));
    await pass(60_000);
    expect(at.told).toEqual([]);
    await poke(button("Shoot"));
    await pass(1000);
    expect(at.told).toEqual([GO_ON]);
  });

  it("goes on where the phone was left on that step since before it stopped", async () => {
    const at = await photograph("Photograph M42", {}, 5);
    await poke(button("Focus"));
    await pass(5000);
    // What it waits for is said there, and there is nothing more to say about it above.
    expect(headline()).toBe("Too few stars to judge the focus");
    expect(document.querySelector(".away button")).toBeNull();
    expect(at.told).toEqual([]);
    await pass(12_000);
    expect(at.told).toEqual([GO_ON]);
  });

  it("waits for whoever would rather focus again, with the star on show", async () => {
    const at = await photograph();
    await poke(button("Focus again"));
    await pass(60_000);
    expect(at.told).toEqual([]);
    expect(headline()).toBe("Too few stars to judge the focus");
    expect(line()).toMatch(/^If it was sharp before, go ahead\. It waits for you until \d+:\d\d\s[AP]M\.$/);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("asks on a phone that has not begun it", async () => {
    const at = await photograph(null);
    await pass(60_000);
    expect([headline(), at.told]).toEqual(["Too few stars to judge the focus", []]);
  });

  it("is checked once more, where a list is about to go on over whoever is turning the focuser", async () => {
    const wide = (history: number[]) => {
      const px = history.at(-1);
      const star = { ...nights.star.imaging.focus.aid.star, px, held: history.length, history, found: false };
      return { stage: "fine", star };
    };
    const at = await photograph(null, wide([6.4, 6.6, 7.4, 8.2, 9.3, 9.6]), 0, "plan");
    await pass(285_000);
    expect(at.told).toEqual([]);
    await pass(10_000);
    expect(at.told).toEqual(['POST /api/imaging/run/continue {"anyway":false}']);
  });

  it("keeps its picture as it is when that is answered", async () => {
    const at = await photograph(null, { state: "ended", ended_reason: "stopped" });
    const sheet = () => document.querySelector<HTMLElement>(".app")!.dataset["sheet"];
    const before = sheet();
    expect(headline()).toBe("Too few stars to judge the focus");
    await poke(button("Photograph anyway"));
    await pass(1000);
    expect([at.told, line(), sheet()]).toEqual([[GO_ON], expect.stringMatching(/^Stay until/), before]);
  });

  it("goes on as soon as the phone comes out of the pocket again", async () => {
    const at = await photograph();
    await hide(true);
    await pass(240_000);
    expect(at.told).toEqual([]);
    await hide(false);
    await pass(1000);
    expect(at.told).toEqual([GO_ON]);
  });

  it("is told again where the first time was lost, and nobody hears of that", async () => {
    const at = await photograph();
    at.refuse.push(["/api/imaging/run/continue", 503, "busy"]);
    await pass(12_000);
    expect([at.told, line()]).toEqual([[GO_ON], FEW]);
    await pass(5000);
    expect(at.told).toEqual([GO_ON, GO_ON]);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
