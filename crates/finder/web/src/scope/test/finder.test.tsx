// The finder camera's own focuser, on the whole page: from stars too soft for the console to find to the sharpest
// they get. What a picture shows is told to the page here, for there are no pictures to read.
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FinderFocus, LiveReport } from "../../api";
import { button, fresh, headline, night, open, poke } from "./page";

fresh();
afterEach(() => vi.useRealTimers());

const line = () => document.querySelector("header.say p")?.textContent;
const figure = () => document.querySelector(".figure")?.getAttribute("aria-label");
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

/** The console's side of it: a run that goes on by two frames a second, and what each of them says. */
async function focusing(first: Partial<FinderFocus> = {}) {
  vi.useFakeTimers();
  let run: Partial<FinderFocus> | null = null;
  const sky = { detected: 0, stars: 0, width: null as number | null, best: undefined as number | undefined };
  const next = () => {
    if (run?.state !== "running") return;
    const history = [...run.history!, sky.width].slice(-120);
    const value = sky.width ?? undefined;
    const last = { frame_id: 1, state: value ? "reading" : "too_few_stars", value, ...sky } as FinderFocus["last"];
    run = { ...run, readings: run.readings! + 1, history, last, best: sky.best };
  };
  const begin = () => (run = { state: "running", since: Date.now(), readings: 0, found: false, history: [], ...first });
  // It has not matched the stars for a while.
  const lost = night("swung", (n) => {
    const { steps } = n.setup as { steps: { id: string; state: string; reason?: string }[] };
    Object.assign(
      steps.find((s) => s.id === "first_solve")!,
      { state: "not_done", reason: "Solves failing" },
    );
  });
  const at = await open(lost, {
    answer: {
      "/api/finder-camera/focus": () => (next(), { focus: run }),
      "POST /api/finder-camera/focus": () => ({ focus: begin() }),
      "DELETE /api/finder-camera/focus": () => ({ focus: (run = { ...run, state: "ended", ended: "stopped" }) }),
    },
  });
  const page = await import("../console");
  await pass(1000);
  expect(headline()).toBe("No match with the stars yet");
  await poke(button("Focus the finder"));
  await pass(1000);
  let seq = 0;
  return {
    at,
    sky,
    orders: () => at.told.filter((t) => t.includes("finder-camera")),
    /** Another device lets go of it, or begins it again. */
    elsewhere: { stops: () => void (run = { ...run, state: "ended", ended: "stopped" }), begins: () => void begin() },
    runs: () => run?.state === "running",
    /** The next picture, with its stars this wide. */
    shows: async (width: number | null) => {
      await act(async () => page.notePicture((seq += 1), width));
      await pass(100);
    },
    sees: (stars: number, matched = false) =>
      act(async () =>
        page.take({
          time: Date.now() / 1000,
          stars,
          report: { status: matched ? "match_found" : "too_few", detected: [] },
        } as unknown as LiveReport),
      ),
  };
}

describe("a finder that is too far out", () => {
  it("is led by the pictures to where the console measures, and on from there", async () => {
    const { sky, shows, sees, orders } = await focusing();
    expect(headline()).toBe("Finding a star");
    await shows(80);
    expect(headline()).toBe("Make the star smaller");
    expect(figure()).toBe("About 80 pixels wide");
    await shows(104);
    expect(headline()).toBe("Turn the other way");
    await shows(61);
    expect([headline(), line()]).toEqual(["Keep going", "Getting smaller, still a long way out."]);
    expect(screen.getByText("When you began")).toBeTruthy();
    expect(button("Stop focusing")).toBeTruthy();
    await pass(3000);
    await shows(14);
    await sees(9, true);
    expect(line()).toBe("It can match the stars now. Smaller is better still.");
    Object.assign(sky, { detected: 21, stars: 12, width: 8.1 });
    await pass(1500);
    expect([figure(), line()]).toEqual(["8.1 pixels wide", "Getting smaller. Best so far 8.1 px."]);
    // The ground still comes down from where it began.
    expect(screen.getByText("80 px")).toBeTruthy();
    // The longer the line, the closer the wrong turn is to its beginning: the label stands on that peak then.
    await pass(20000);
    expect(screen.getByText("100 px")).toBeTruthy();
    expect(screen.queryByText("80 px")).toBeNull();
    await poke(button("Done"));
    expect(orders()).toEqual(["POST /api/finder-camera/focus", "DELETE /api/finder-camera/focus"]);
  });

  it("says nothing of them that it doesn't know yet, where the console can match them and not measure them", async () => {
    // At 13 pixels it takes a few seconds over that, and matches them in some frames and not in others.
    const { sky, shows, sees } = await focusing({ cadence_ms: 250 });
    Object.assign(sky, { detected: 18, stars: 1 });
    await sees(30, true);
    const said: (string | null)[] = [];
    const listen = () => said.at(-1) !== headline() && said.push(headline());
    listen();
    for (const step of [
      () => shows(13),
      () => pass(3200),
      () => sees(6),
      () => shows(13),
      () => pass(1500),
      () => sees(30, true),
      () => shows(13),
      ...Array(12).fill(() => pass(700)),
      () => sees(30, true),
      () => shows(13),
      () => pass(700),
    ]) {
      await step();
      listen();
    }
    expect(said).toEqual(["Hold still", "Make the star smaller"]);
    expect(figure()).toBe("About 13 pixels wide");
    expect(button("Done")).toBeTruthy();
  });

  it("begins with what the console measures where that comes in a moment, and not with a picture before it", async () => {
    const { sky, shows, sees } = await focusing({ cadence_ms: 250 });
    await sees(30, true);
    // Nearly sharp stars are blown out, and look wider in a picture than they are.
    await shows(22);
    expect(headline()).toBe("Hold still");
    Object.assign(sky, { detected: 30, stars: 12, width: 8.1 });
    await pass(1500);
    // Nobody has turned it yet.
    expect([headline(), figure()]).toEqual(["Turn the finder's focuser slowly", "8.1 pixels wide"]);
    expect(screen.queryByText("22 px")).toBeNull();
  });

  it("shows a star that has got smaller smaller, although it moves in on it", async () => {
    const { softScale } = await import("../parts/Finder");
    for (const box of [
      { w: 390, h: 450, strip: 40, m: 20, wide: false, beside: false },
      { w: 900, h: 760, strip: 40, m: 28, wide: true, beside: true },
    ]) {
      const looks = [330, 200, 100, 70, 25, 12].map((px) => px * softScale(box, 1456, px));
      looks.slice(1).forEach((px, i) => expect(px).toBeLessThan(0.85 * looks[i]!));
      expect(looks[0]).toBeLessThan(0.62 * box.w);
      expect(looks.at(-1)).toBeGreaterThan(20);
    }
  });

  it("stays as it is while the console has lost the stars and no picture shows yet how wide they are", async () => {
    const { sky, shows, sees } = await focusing();
    const turns = async (...widths: number[]) => {
      for (const width of widths) {
        Object.assign(sky, { detected: 30, stars: 12, width, best: Math.min(width, sky.best ?? width) });
        await pass(1000);
      }
    };
    await turns(9, 7, 5.4, 4.2, 3.4, 3, 3);
    await sees(30, true);
    await shows(null);
    await turns(3.4, 4.1, 5, 6.3, 8, 10.2);
    const view = () => screen.getByRole("img", { name: /^What the finder camera sees/ }).getAttribute("aria-label");
    const now = () => [headline(), line(), figure(), !!button("Done"), view()];
    const live = "What the finder camera sees, live";
    const back = ["Back to 3.0 px", "You've gone past the sharpest point.", "10.2 pixels wide", true, live];
    expect(now()).toEqual(back);
    Object.assign(sky, { detected: 0, stars: 0, width: null });
    for (let i = 0; i < 5; i += 1) {
      await pass(1000);
      expect(now()).toEqual(back);
      expect(screen.getByText("Best so far 3.0 px")).toBeTruthy();
    }
    await shows(16);
    expect([headline(), figure()]).toEqual(["Make the star smaller", "About 16 pixels wide"]);
    expect(screen.getByRole("img", { name: /moved in on its brightest star$/ })).toBeTruthy();
  });

  it("gets a shorter exposure once its stars are sharp, and goes on from where it was", async () => {
    const { sky, shows, sees, orders } = await focusing();
    await shows(40);
    await shows(12);
    Object.assign(sky, { detected: 104, stars: 0 });
    await pass(3500);
    expect(headline()).toBe("Hold still");
    expect(line()).toBe("The stars are sharp and bright now, so it sets a shorter exposure.");
    expect(figure()).toBe("12.0 pixels wide");
    expect(orders().at(-1)).toBe("DELETE /api/finder-camera/focus");
    // It waits until there are no more stars than the camera wants, and that is not at once.
    await sees(90);
    await pass(3000);
    expect(orders()).toHaveLength(2);
    await sees(38, true);
    Object.assign(sky, { detected: 38, stars: 22, width: 3.1 });
    await pass(1500);
    expect(orders().at(-1)).toBe("POST /api/finder-camera/focus");
    await pass(1500);
    expect([figure(), line()]).toEqual(["3.1 pixels wide", "Getting smaller. Best so far 3.1 px."]);
    expect(screen.getByText("40 px")).toBeTruthy();
    expect(orders()).toHaveLength(3);
  });

  it("names the same best in the graph as in words, also where the console begins anew and has none yet", async () => {
    const { sky, sees, orders } = await focusing();
    Object.assign(sky, { detected: 30, stars: 12, width: 3.9, best: 3.9 });
    await pass(3000);
    expect([line(), screen.getByText(/^Best so far 3.9 px$/)]).toEqual(["Best so far 3.9 px.", expect.anything()]);
    await sees(38, true);
    Object.assign(sky, { detected: 104, stars: 0, width: null });
    await act(async () => (await import("../console")).notePicture(1, null));
    await pass(3500);
    expect(headline()).toBe("Hold still");
    Object.assign(sky, { detected: 38, stars: 22, width: 3.3, best: undefined });
    await pass(3000);
    expect(orders()).toHaveLength(3);
    expect(line()).toMatch(/Best so far 3.3 px.$/);
    expect(screen.getByText(/^Best so far 3.3 px$/)).toBeTruthy();
  });

  it("gets a longer exposure when its stars have grown too faint to show", async () => {
    const { shows, orders } = await focusing();
    await shows(30);
    await shows(null);
    expect(headline()).toBe("Make the star smaller");
    await shows(null);
    expect([headline(), line()]).toEqual(["Hold still", "Too little shows here, so it tries a longer exposure."]);
    await pass(1000);
    await shows(88);
    await pass(3000);
    expect(orders()).toHaveLength(3);
    expect(headline()).toBe("Turn the other way");
    expect(figure()).toBe("About 90 pixels wide");
  });

  it("is led back when the star was lost, and is not sent out again for having come back", async () => {
    const { shows } = await focusing();
    await shows(90);
    await shows(115);
    expect(headline()).toBe("Turn the other way");
    await shows(null);
    await shows(null);
    expect(headline()).toBe("Hold still");
    // A longer exposure does not show it either.
    await pass(9000);
    expect([headline(), line()]).toEqual(["Star lost", "Turn back a little, or point at a bright star again."]);
    await shows(140);
    expect(headline()).toBe("Make the star smaller");
    await shows(105);
    expect(headline()).toBe("Keep going");
  });

  it("is let be by whoever stops it, also while the exposure is being found", async () => {
    const { shows, orders } = await focusing();
    await shows(null);
    await shows(null);
    expect(headline()).toBe("Hold still");
    await pass(1000);
    await poke(button("Stop focusing"));
    await pass(9000);
    expect(headline()).not.toBe("Hold still");
    expect(figure()).toBeUndefined();
    expect(orders().filter((o) => o.startsWith("POST"))).toHaveLength(1);
  });

  it("is let be once the page is closed, also while the exposure is being found", async () => {
    const { shows, orders } = await focusing();
    await shows(null);
    await shows(null);
    expect(headline()).toBe("Hold still");
    await pass(1000);
    cleanup();
    const before = orders();
    await pass(20_000);
    expect(orders()).toEqual(before);
  });

  it("is let be also where the order to go on is on its way already", async () => {
    const { shows, runs } = await focusing();
    const quick = globalThis.fetch;
    let left = 0;
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST" && String(input).includes("finder-camera")) {
        left += 1;
        await new Promise((then) => setTimeout(then, 400));
      }
      return quick(input, init);
    });
    await shows(null);
    await shows(null);
    await pass(1500);
    await shows(52);
    while (left === 0) await pass(100);
    await poke(button("Stop focusing"));
    await pass(5000);
    expect(runs()).toBe(false);
    expect(headline()).toBe("No match with the stars yet");
  });

  it.each([3, 5, 8, 20])("begins it again although the Wi-Fi is gone for %i seconds", async (seconds) => {
    const { at, shows, runs } = await focusing();
    await shows(40);
    await shows(null);
    await shows(null);
    expect(headline()).toBe("Hold still");
    await pass(1500);
    // The stars show again, so it is about to go on.
    await shows(52);
    at.down = true;
    await pass(1000 * seconds);
    at.down = false;
    await pass(4000);
    expect(runs()).toBe(true);
    expect(figure()).toBe("About 50 pixels wide");
    expect(screen.getByText("When you began")).toBeTruthy();
  });

  it("needs no other exposure where the stars were only hidden for a while", async () => {
    const { sky, shows, orders } = await focusing();
    await shows(20);
    await shows(null);
    await shows(null);
    await pass(8000);
    expect(orders()).toHaveLength(3);
    // The cloud has gone, and there is no other picture yet.
    Object.assign(sky, { detected: 21, stars: 12, width: 8.1 });
    await pass(9000);
    expect(figure()).toBe("8.1 pixels wide");
    expect(orders()).toHaveLength(3);
  });
});

describe("the finder's focuser with a second device open", () => {
  const measured = { detected: 21, stars: 12, width: 8.1 };

  it("stays on the screen while the other one finds the exposure", async () => {
    const { sky, shows, elsewhere, orders } = await focusing();
    await shows(40);
    await shows(30);
    // The picture shows nothing, on that one as well.
    await shows(null);
    elsewhere.stops();
    for (let i = 0; i < 8; i += 1) {
      await pass(1000);
      expect(headline()).toBe("Keep going");
    }
    elsewhere.begins();
    Object.assign(sky, measured);
    await pass(2000);
    expect(figure()).toBe("8.1 pixels wide");
    // It is still the same line, from where it began.
    expect(screen.getByText("40 px")).toBeTruthy();
    expect(orders()).toHaveLength(1);
  });

  it("leaves when it was stopped there for good, and at once where nothing speaks for another exposure", async () => {
    for (const [last, after] of [
      [30, 1500],
      [null, 12_000],
    ] as const) {
      const { shows, elsewhere } = await focusing();
      await shows(40);
      await shows(last);
      elsewhere.stops();
      await pass(after);
      expect(headline()).toBe("No match with the stars yet");
      cleanup();
      vi.useRealTimers();
    }
  });

  it("stays stopped, although the other one was about to begin it again", async () => {
    const { shows, elsewhere, orders, runs } = await focusing();
    await shows(40);
    await shows(null);
    elsewhere.stops();
    await pass(1500);
    await poke(button("Stop focusing"));
    await pass(1500);
    elsewhere.begins();
    await pass(5000);
    expect(runs()).toBe(false);
    expect(headline()).toBe("No match with the stars yet");
    expect(orders().filter((o) => o.startsWith("DELETE"))).toHaveLength(2);
  });

  it.each([1000, 2000, 4000])("lets be what somebody begins there %i ms after Done here", async (ms) => {
    const { sky, shows, elsewhere, orders, runs } = await focusing();
    await shows(40);
    Object.assign(sky, measured);
    await pass(1500);
    await poke(button("Done"));
    await pass(ms);
    elsewhere.begins();
    await pass(6000);
    expect(runs()).toBe(true);
    expect(orders().filter((o) => o.startsWith("DELETE"))).toHaveLength(1);
    // And this one follows it.
    expect(figure()).toBe("8.1 pixels wide");
  });

  it("joins in where it was begun there", async () => {
    const { at, sky, shows, elsewhere } = await focusing();
    await shows(40);
    await poke(button("Stop focusing"));
    await pass(11_000);
    elsewhere.begins();
    at.refuse.push(["/api/finder-camera/focus", 409, "the finder camera's focus aid is already running"]);
    await poke(button("Focus the finder"));
    Object.assign(sky, measured);
    await pass(1500);
    expect(figure()).toBe("8.1 pixels wide");
    // And it follows by itself where nobody touches this one.
    await poke(button("Done"));
    await pass(11_000);
    elsewhere.begins();
    await pass(6000);
    expect(figure()).toBe("8.1 pixels wide");
  });
});
