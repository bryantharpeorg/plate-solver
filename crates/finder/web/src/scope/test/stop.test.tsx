// Stop, and what ends a photograph.
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  fresh,
  headline,
  later,
  night,
  open,
  poke,
  press,
  stop,
  stoppedOnTheWay,
  tap,
  button,
  type Body,
  type Recorded,
} from "./page";

fresh();

describe("Stop leaves the screen", () => {
  it("and a press that comes just too late does not start something else", async () => {
    const at = await open(night("going"));
    await waitFor(() => expect(stop()).not.toBeNull());
    at.now = stoppedOnTheWay();
    await waitFor(() => expect(stop()).toBeNull(), { timeout: 4000 });
    const next = within(document.querySelector<HTMLElement>("footer.act")!).getByRole("button");
    await poke(next);
    expect(at.told).toEqual([]);
    await press(next);
    expect(at.told).not.toEqual([]);
  });

  it("and somebody who goes on hammering on it does not set it off again", async () => {
    const at = await open(night("going"));
    await waitFor(() => expect(stop()).not.toBeNull());
    await press(stop()!);
    at.now = stoppedOnTheWay();
    await waitFor(() => expect(stop()).toBeNull(), { timeout: 4000 });
    at.told.length = 0;
    const next = within(document.querySelector<HTMLElement>("footer.act")!).getByRole("button");
    expect(next.textContent).toBe("Carry on to M42");
    for (let i = 0; i < 4; i += 1) {
      await poke(next);
      await later(900);
    }
    expect(at.told).toEqual([]);
    // Once they have let go of it for a moment it is a button like any other.
    await press(next);
    await waitFor(() => expect(at.told).toContain("POST /api/goto"));
  });

  it("nor does the second tap of a double tap press what came up under it", async () => {
    const at = await open(night("focused"));
    // One button in one place: "Choose M42", then "Photograph M42".
    await press(button(/^Choose /));
    const next = button(/^Photograph /);
    await poke(next);
    await later(50);
    expect(at.told).toEqual([]);
    expect(screen.queryByRole("dialog")).toBeNull();
    await press(next);
    await waitFor(() => expect(at.told.length).toBeGreaterThan(0));
  });
});

describe("Stop under a finger that has just pressed something else", () => {
  /** A finger that comes down so far beside where it last did. */
  const at = (it: HTMLElement, clientX = 200) => act(async () => void fireEvent.click(it, { clientX, clientY: 700 }));
  const setOff = async () => {
    const told = await open(stoppedOnTheWay());
    // The console takes its time over the move.
    told.answer["POST /api/goto"] = () => new Promise(() => {});
    await waitFor(() => expect(button("Carry on to M42").dataset["late"]).toBeUndefined());
    await at(button("Carry on to M42"));
    expect(stop()).not.toBeNull();
    return told.told;
  };

  it("does not take the second half of a double tap, which nobody meant for it", async () => {
    const told = await setOff();
    await at(stop()!, 206);
    expect(told).not.toContain("POST /api/stop");
    await later(400);
    await at(stop()!, 206);
    expect(told).toContain("POST /api/stop");
  });

  it("takes every one of several quick taps that are", async () => {
    const told = await setOff();
    await later(400);
    for (let i = 0; i < 3; i += 1) await at(stop()!);
    expect(told.filter((t) => t === "POST /api/stop").length).toBeGreaterThan(1);
  });

  it("takes one at once that comes down somewhere else", async () => {
    const told = await setOff();
    await at(stop()!, 320);
    expect(told).toContain("POST /api/stop");
  });
});

describe("Stop", () => {
  it("is there as soon as a move is asked for, and goes through before the console has answered", async () => {
    const at = await open(stoppedOnTheWay());
    await waitFor(() => expect(headline()).toBe("Stopped"));
    expect(stop()).toBeNull();
    let answer = () => {};
    const quick = globalThis.fetch;
    vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
      String(input) === "/api/goto"
        ? new Promise<Response>((done) => (answer = () => done(new Response("{}"))))
        : quick(input, init),
    );
    await tap("Carry on to M42");
    await tap("Stop the telescope");
    expect(at.told).toEqual(["POST /api/stop"]);
    // Answered at last, the move that was called off does not go on to take hold of the target. The Stop may
    // have got there before the move did, so it is said once more.
    await act(async () => answer());
    await later(50);
    expect(at.told).toEqual(["POST /api/stop", "POST /api/stop"]);
  });

  it("leaves nothing to be said of an order the telescope turned down meanwhile", async () => {
    const at = await open(stoppedOnTheWay());
    await waitFor(() => expect(headline()).toBe("Stopped"));
    let answer = () => {};
    const real = fetch;
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      path === "/api/goto"
        ? new Promise((done) => {
            const no = JSON.stringify({ error: "M42 is below the lowest height" });
            answer = () => done(new Response(no, { status: 409 }));
          })
        : real(path, init),
    );
    await tap("Carry on to M42");
    await tap("Stop the telescope");
    await act(async () => answer());
    await later(50);
    expect(screen.queryByRole("alert")).toBeNull();
    // It never set out, so there is nothing to stop once more.
    expect(at.told).toEqual(["POST /api/stop"]);
  });

  it("is said again, one at a time, until the mount has taken it", async () => {
    const at = await open(night("going"));
    let heard = false;
    at.answer = { "POST /api/stop": () => ({ stopped: true, acknowledged: heard }) };
    await tap("Stop the telescope");
    expect(headline()).toBe("It may still be moving");
    await waitFor(() => expect(at.told.length).toBeGreaterThan(2), { timeout: 4000 });
    heard = true;
    await waitFor(() => expect(headline()).not.toBe("It may still be moving"), { timeout: 3000 });
    const said = at.told.length;
    await later(1300);
    expect(at.told).toHaveLength(said);
  });

  it("is one press away while someone looks at another step", async () => {
    const at = await open(night("going"));
    for (const step of ["Start", "Choose"]) {
      await tap(step);
      expect(document.querySelector("footer .stop")).toBeNull();
      expect(stop()).not.toBeNull();
    }
    await tap("Stop the telescope");
    expect(at.told).toEqual(["POST /api/stop"]);
    // And not once it has stopped, or while it only follows the sky.
    at.now = stoppedOnTheWay();
    await waitFor(() => expect(stop()).toBeNull(), { timeout: 4000 });
  });

  it("is always in the menu", async () => {
    const at = await open(night("runStacking"));
    expect(stop()).toBeNull();
    await tap("More");
    await tap(/^Stop the telescope/);
    expect(at.told).toEqual(["POST /api/stop"]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("calls off a move that was still waiting for the mount to be still", async () => {
    const at = await open(stoppedOnTheWay());
    await waitFor(() => expect(headline()).toBe("Stopped"));
    for (let i = 0; i < 9; i += 1) at.refuse.push(["/api/goto", 409, "the mount is already moving"]);
    await tap("Carry on to M42");
    await tap("Stop the telescope");
    await later(1000);
    expect(at.told.at(-1)).toBe("POST /api/stop");
    expect(at.told.filter((t) => t.startsWith("POST /api/track"))).toEqual([]);
  });

  it("says so when it did not get through, and stays until the telescope is seen at rest", async () => {
    const at = await open(night("going"));
    at.refuse.push(["/api/stop", 500, "no"]);
    await tap("Stop the telescope");
    expect(headline()).toBe("It may still be moving");
    expect(screen.getByText(/^Stop did not get through\./)).toBeTruthy();
    expect(stop()).not.toBeNull();
    at.now = stoppedOnTheWay();
    await waitFor(() => expect(headline()).toBe("Stopped"), { timeout: 4000 });
  });

  it("is not taken for done when the mount never confirmed it", async () => {
    const at = await open(night("going"));
    // The console has given up its GoTo, and has lost the telescope: it cannot know whether it stopped.
    const cutOff = night("going", (n) => {
      n.session.goto = { ...(n.session.goto as Body), state: "halted" };
      n.session.track = { ...(n.session.track as Body), wanted: false, state: "off", ended_reason: "stopped" };
      n.session.mount = { ...(n.session.mount as Body), connected: false, moving: false };
    });
    at.answer = { "POST /api/stop": () => ((at.now = cutOff), { stopped: true, acknowledged: false }) };
    await tap("Stop the telescope");
    await waitFor(() => expect(headline()).toBe("It may still be moving"));
    expect(screen.getByText(/use the switch on the mount/)).toBeTruthy();
    expect(stop()).not.toBeNull();
  });

  it("says when there is no answer at all, long before the telescope is given up for lost", async () => {
    const at = await open(night("going"));
    at.down = "silent";
    await tap("Stop the telescope");
    await waitFor(() => expect(screen.getByText(/^No answer yet\./)).toBeTruthy(), { timeout: 3000 });
    expect(stop()).not.toBeNull();
  });
});

describe("ending a photograph", () => {
  const planned = (n: Recorded) => void ((n.imaging["run"] as Body)["by"] = "plan");
  const item = (name: string) => {
    const nothing = { stacked_s: 0, stacked_subs: 0, runs: 0, failures: 0, saved_runs: [], done: false };
    return { target: name, name, duration_s: 7200, ...nothing };
  };
  const plan = (more: Body = {}): Body => ({
    state: "running",
    items: [item("M42"), item("M81")],
    expected: [],
    current: { item: 0 },
    rest_at_end: true,
    alerts: [],
    ...more,
  });

  it("asks first, saves it and stays where it is", async () => {
    const at = await open(night("runStacking"));
    await tap("End and save");
    expect(at.told).toEqual([]);
    const sheet = within(screen.getByRole("dialog"));
    expect(sheet.getByText(/will be saved/)).toBeTruthy();
    await press(sheet.getByRole("button", { name: "End and save" }));
    expect(at.told).toEqual(["DELETE /api/imaging/run"]);
  });

  it("does not ask when there is nothing to lose", async () => {
    const at = await open(night("runFocusPause"));
    await tap("Cancel M42");
    expect(at.told).toEqual(["DELETE /api/imaging/run"]);
  });

  it.each([
    ["End it and put the telescope away", true],
    ["End it and leave the telescope here", false],
  ])("says when a night plan ends with it, and asks where to leave the telescope: %s", async (answer, rest) => {
    const at = await open(night("runStacking", planned), { answer: { "/api/imaging/plan": () => plan() } });
    // The others on the list stand under the picture.
    expect(await screen.findByText("M81")).toBeTruthy();
    await tap("End the night");
    expect(screen.getByText(/rest of the list won't be photographed/)).toBeTruthy();
    await tap(answer);
    expect(at.told).toEqual([`POST /api/imaging/plan/stop {"rest":${rest}}`]);
  });

  it("does not ask about putting it away on a night that was to leave it where it points", async () => {
    const staying = { "/api/imaging/plan": () => plan({ rest_at_end: false }) };
    const at = await open(night("runStacking", planned), { answer: staying });
    expect(await screen.findByText("M81")).toBeTruthy();
    await tap("End the night");
    expect(screen.queryByRole("button", { name: /put the telescope away/ })).toBeNull();
    await press(within(screen.getByRole("dialog")).getAllByRole("button")[0]!);
    expect(at.told).toEqual(['POST /api/imaging/plan/stop {"rest":false}']);
  });

  it("waits until a night plan has closed its books before it asks for anything else", async () => {
    const at = await open(night("runStacking", planned));
    // It answers at once, and is busy saving for a while after that.
    let now = plan({ items: [item("M42")], current: null });
    at.answer["/api/imaging/plan"] = () => now;
    at.answer["POST /api/imaging/plan/stop"] = () => (now = { ...now, state: "resting" });
    await tap("Choose");
    await tap(/^Choose /);
    await tap(/^Photograph /);
    await press(within(screen.getByRole("dialog")).getByRole("button", { name: /^Photograph / }));
    await later(300);
    expect(at.told).toEqual(['POST /api/imaging/plan/stop {"rest":false}']);
    now = { ...now, state: "ended", ended: null };
    await waitFor(() => expect(at.told.at(-1)).toMatch(/^POST \/api\/imaging\/run/), { timeout: 3000 });
    expect(at.told[1]).toMatch(/^PUT \/api\/session/);
  });

  it("goes no further when Stop is pressed while it is being saved", async () => {
    const at = await open(night("runStacking"));
    let saved = () => {};
    const real = fetch;
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      init?.method === "DELETE"
        ? new Promise((done) => {
            saved = () => void real(path, init).then(done);
          })
        : real(path, init),
    );
    await tap("Choose");
    await tap(/^Choose /);
    await tap(/^Photograph /);
    await press(within(screen.getByRole("dialog")).getByRole("button", { name: /^Photograph / }));
    await tap("More");
    await tap(/^Stop the telescope/);
    await act(async () => saved());
    await later(300);
    expect(at.told).toEqual(["POST /api/stop", "DELETE /api/imaging/run"]);
  });

  it("goes on with a night the way it was to end", async () => {
    let plan_: Body = plan({ state: "ended", rest_at_end: false });
    const over = night("runEnded", (n) => {
      planned(n);
      const { time } = n.session;
      plan_["night"] = { end: time + 9 * 3600, sunrise: time + 10 * 3600 };
      const got = { runs: 1, stacked_s: 8, stacked_subs: 8, saved_runs: ["r"] };
      plan_["items"] = [{ ...item("M42"), ...got }, item("M81")];
      const from = { start: time, stacking_from: time + 240 };
      plan_["expected"] = [{ item: 1, ...from, end: time + 7440, until: "share" }];
      // At its end it lets go of the sky.
      n.session.track = { ...(n.session.track as Body), wanted: false, state: "off" };
      n.session["mount"] = { ...(n.session["mount"] as Body), moving: false };
      plan_["ended"] = { reason: "pushed_away", at: n.session.time - 60, message: "", rested: false };
    });
    const at = await open(over, { answer: { "/api/imaging/plan": () => plan_ } });
    // Begun again, the console means to put it away at the end whatever was said before.
    at.answer["POST /api/imaging/plan/start"] = () => (plan_ = plan({ rest_at_end: true }));
    at.answer["PUT /api/imaging/plan/rest_at_end"] = () => (plan_ = plan({ rest_at_end: false }));
    await waitFor(() => expect(button("Carry on with the night")).toBeTruthy());
    await tap("Carry on with the night");
    await waitFor(() =>
      expect(at.told).toEqual([
        'POST /api/imaging/plan/start {"carry_on":true}',
        'PUT /api/imaging/plan/rest_at_end {"rest_at_end":false}',
      ]),
    );
  });

  it("asks even before the first photo when it is a night plan's", async () => {
    const at = await open(night("runFocusPause", planned));
    await tap("End the night");
    expect(at.told).toEqual([]);
    expect(screen.getByText(/rest of the list won't be photographed/)).toBeTruthy();
  });
});

describe("a photograph with no picture of its own yet", () => {
  /** M31's photograph is under way or over, and the console still holds M42's stack. */
  const borrowed = (name: "runStacking" | "runEnded", state?: string) =>
    night(name, (n) => {
      const run = n.imaging["run"] as Body;
      run["target"] = { ...(run["target"] as Body), id: "NGC 224", name: "M31" };
      run["folder"] = state == null ? "runs/0999-m31" : undefined;
      run["subs"] = { stacked: 0, dropped: {} };
      const target = n.session["target"] as Body;
      n.session["target"] = { ...target, id: "NGC 224", messier: "M31", common_names: ["Andromeda Galaxy"] };
    });

  it("never shows, saves or counts the last target's under its name", async () => {
    for (const n of [borrowed("runEnded"), borrowed("runEnded", "not begun"), borrowed("runStacking", "not begun")]) {
      await open(n);
      expect(screen.queryByRole("link", { name: "Save picture" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Look closer" })).toBeNull();
      expect(screen.queryByAltText(/so far/)).toBeNull();
      expect(document.body.textContent).not.toMatch(/\b[1-9]\d* photos/);
      cleanup();
    }
  });

  it("is not brightened into a new stack by a tap that comes as it ends", async () => {
    const at = await open(
      night("runStacking", (n) => {
        const run = n.imaging["run"] as Body;
        run["settings"] = { ...(run["settings"] as Body), subs: null, duration_s: 600 };
        run["limit_at"] = n.session.time + 600;
      }),
    );
    const mine = at.now.imaging["stack"] as Body;
    at.answer["POST /api/imaging/stack"] = () => ({ ...at.now.imaging, stack: { ...mine, id: "0999", stacked: 0 } });
    await tap("Look closer");
    await tap("Clean up");
    fireEvent.input(screen.getByRole("slider", { name: "Brightness" }), { target: { value: 90 } });
    // That is the phone's own affair, and noted down there.
    await waitFor(() => expect(localStorage.getItem("finder.looks")).toContain("0.9"));
    expect(at.told).toEqual([]);
  });

  it("shows its own from the moment there is one", async () => {
    await open(night("runEnded"));
    await tap("Look closer");
    expect(screen.getByRole("link", { name: "Save picture" })).toBeTruthy();
  });
});
