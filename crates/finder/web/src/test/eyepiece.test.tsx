// What somebody sees and does at the eyepiece, on the whole page.
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LiveReport } from "../api";
import { button, fresh, headline, later, night, open, passes, press, tap, type Body, type Recorded } from "./page";

fresh();

/** Pictures that are there as soon as they are asked for, as large as the finder camera sends them. */
function pictures([w, h] = [640, 478]) {
  vi.stubGlobal("Image", function () {
    const img = document.createElement("img");
    const own = { naturalWidth: { value: w }, naturalHeight: { value: h } };
    return Object.defineProperties(img, {
      ...own,
      src: { set: () => queueMicrotask(() => img.onload?.(new Event("load"))) },
    });
  });
}

/** The finder camera has looked once more. */
async function sees(more: Partial<Omit<LiveReport, "report">> & { report?: object }) {
  const { take } = await import("../console");
  const report = {
    width: 1456,
    height: 1088,
    status: "match_found",
    detected: [],
    objects: [],
    pointing: null,
    ...more.report,
  };
  const live = { frame_id: 7, preview_seq: 7, pointing_seq: 7, time: Date.now() / 1000, stars: 9, ...more, report };
  await act(async () => take(live as unknown as LiveReport));
}

/** Where a pixel of the finder camera's picture is on the screen, by what the browser is told about that picture. */
function drawn(px: number, py: number): [number, number] {
  const { transform } = document.querySelector<HTMLElement>(".photo")!.style;
  const [x, y, , deg = 0, s] = /translate\((\S+)px, (\S+)px\)( rotate\((\S+)deg\))? scale\((\S+)\)/
    .exec(transform)!
    .slice(1)
    .map((v, i) => (i === 2 ? 0 : Number(v ?? 0))) as [number, number, number, number, number];
  const rad = (deg * Math.PI) / 180;
  // It comes smaller than the camera took it.
  const [u, v] = [(px * 640 * s) / 1456, (py * 640 * s) / 1456];
  return [x + u * Math.cos(rad) - v * Math.sin(rad), y + u * Math.sin(rad) + v * Math.cos(rad)];
}

describe("the finder's picture, the right way up", () => {
  // Four that change places with each other where the picture is turned and the tap is not.
  const stars: [number, number][] = [
    [628, 444],
    [828, 444],
    [828, 644],
    [628, 644],
  ];
  const turned = (up_deg: number) =>
    sees({ up_deg, report: { detected: stars } }).then(() => sees({ up_deg, report: { detected: stars } }));

  it.each([0, 90, 137, 300])("gives back the star that was tapped, with up at %s°", async (up_deg) => {
    pictures();
    const at = await open(night("swung"));
    await turned(up_deg);
    await waitFor(() => expect(document.querySelector<HTMLElement>(".photo")!.style.transform).toContain("translate"));
    for (const [x, y] of stars) {
      const [clientX, clientY] = drawn(x, y);
      await act(async () => void fireEvent.click(document.querySelector(".touch")!, { clientX, clientY }));
      expect(headline()).toBe("This star?");
      await tap("Line up on this star");
      expect(at.told.at(-1)).toBe(`POST /api/aim {"frame_id":7,"x":${x},"y":${y}}`);
      await tap("Align");
    }
    // Up in it is up: this star is as far from the middle as that one, straight above it.
    const rad = (up_deg * Math.PI) / 180;
    const [middle, above] = [drawn(728, 544), drawn(728 + 200 * Math.sin(rad), 544 - 200 * Math.cos(rad))];
    expect(above[0] - middle[0]).toBeCloseTo(0, 4);
    expect(above[1]).toBeLessThan(middle[1] - 50);
  });

  it("stays so while nothing matches, and the next time somebody opens the page", async () => {
    pictures();
    await open(night("swung"));
    await turned(137);
    const transform = () => document.querySelector<HTMLElement>(".photo")!.style.transform;
    await waitFor(() => expect(transform()).toContain("rotate(-137deg)"));
    await sees({ report: { status: "no_match", detected: stars } });
    await sees({ report: { status: "no_match", detected: stars } });
    expect(transform()).toContain("rotate(-137deg)");
    cleanup();
    await open(night("swung"));
    await sees({ report: { status: "no_match", detected: stars } });
    await waitFor(() => expect(transform()).toContain("rotate(-137deg)"));
  });

  it("has the target's outline on it as large as the target is, and lying as it does", async () => {
    pictures();
    await open(
      night("there", (n) => {
        // A target whose long side is known to point somewhere, and what the console says of its place.
        for (const target of [n.session.target, (n.session.track as Body).target]) (target as Body).pa_deg = 30;
        ((n.session.guidance as Body).placement as Body).angle = 293.58;
      }),
    );
    const outline = () => document.querySelector(".spots ellipse")!;
    /** Where the tip of its long side is, and where it ought to be: so many pixels that way from its middle. */
    const tip = () => {
      const [, x, y, lies] = /translate\((\S+) (\S+)\) rotate\((\S+)\)/.exec(outline().getAttribute("transform")!)!;
      const [long, turn] = [Number(outline().getAttribute("rx")), (Number(lies) * Math.PI) / 180];
      return [Number(x) + long * Math.cos(turn), Number(y) + long * Math.sin(turn)];
    };
    const sure = (x: number, y: number, long: number, angle: number) =>
      drawn(x + long * Math.sin((angle * Math.PI) / 180), y - long * Math.cos((angle * Math.PI) / 180));
    const near = (a: number[], b: number[]) => expect(Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!)).toBeLessThan(1);
    await turned(300);
    await waitFor(() => expect(document.querySelector<HTMLElement>(".photo")!.style.transform).toContain("rotate"));
    near(tip(), sure(727.19, 543.22, 90.67, 293.58));
    expect(Number(outline().getAttribute("ry")) / Number(outline().getAttribute("rx"))).toBeCloseTo(2 / 3, 2);
    // Of a picture that matched since, the page knows by itself where in it the target is.
    await sees({ up_deg: 300, preview_seq: 8, report: { pointing: BESIDE_ORION } });
    near(tip(), sure(1412.29, 86.29, 90.66, 323.14 - 30));
  });
});

/** Which sky a picture shows, as the simulated finder camera had it. */
const BESIDE_ORION = {
  ra_deg: 90.613412,
  dec_deg: -4.991383,
  north_deg: 322.549902,
  arcsec_per_px: 29.780686,
  constellation: { abbr: "Mon", name: "Monoceros" },
};
/** And as a finder camera with a longer lens has it, when M42 is in the middle. */
const ON_ORION = {
  ra_deg: 83.81867,
  dec_deg: -5.38967,
  north_deg: 100,
  arcsec_per_px: 6.5,
  constellation: { abbr: "Ori", name: "Orion" },
};

const step = (n: Recorded, id: string) => (n.setup.steps as Body[]).find((s) => s.id === id)!;
const lined = (n: Recorded) => void (step(n, "line_up").state = "done");
/** Nothing is held, and nothing was: it stands wherever it was put. */
const stands = (n: Recorded) => {
  lined(n);
  Object.assign(n.session, { track: {}, target: null, goto: undefined, guidance: undefined });
};
const line = () => document.querySelector(".say p")?.textContent;
const small = () => [...document.querySelectorAll(".others button")].map((b) => b.textContent);
const GO = 'POST /api/track {"on":true,"here":true}';

describe("the names in the eyepiece's view", () => {
  it("say what a thing is when they are tapped, and nothing moves until it is told to", async () => {
    pictures();
    const at = await open(night("there", lined));
    await sees({ up_deg: 137, report: { pointing: ON_ORION } });
    await tap("M43, De Mairan's Nebula");
    expect([headline(), line()]).toEqual(["De Mairan's Nebula M43", "Nebula, 8′ from M42. In the same view."]);
    expect(at.told).toEqual([]);
    await tap("Stay on M42");
    expect(headline()).toBe("Orion Nebula M42");
    await tap("M43, De Mairan's Nebula");
    await tap("Go to M43");
    expect(at.told).toContain('PUT /api/session {"target":"M43"}');
  });

  it("stay through a picture whose stars nobody knows, while it follows the sky", async () => {
    pictures();
    await open(night("there", lined));
    await sees({ up_deg: 137, report: { pointing: ON_ORION } });
    await sees({ up_deg: 137, preview_seq: 8, report: { status: "no_match" } });
    expect(button("M43, De Mairan's Nebula")).toBeTruthy();
  });

  it("go when their thing does, with whatever was asked about it", async () => {
    pictures();
    await open(night("there", lined));
    await sees({ up_deg: 137, report: { pointing: ON_ORION } });
    await tap("M43, De Mairan's Nebula");
    await sees({ up_deg: 137, preview_seq: 8, report: { pointing: BESIDE_ORION } });
    expect(screen.queryByRole("button", { name: /^M43/ })).toBeNull();
    expect(headline()).toBe("Orion Nebula M42");
  });

  it("are only to go by where they are a star's: the console knows none", async () => {
    pictures();
    await open(night("swung", stands));
    await tap("Look");
    await sees({ report: { pointing: { ...ON_ORION, ra_deg: 78.7, dec_deg: -8.3 } } });
    expect(screen.getByText("Rigel").closest("button")).toBeNull();
  });
});

describe("what is close by", () => {
  const near = () => [...document.querySelectorAll<HTMLElement>(".near button")];

  it("says what it is on a tap, for it lies beside the arrows, and is gone to only when that is asked for", async () => {
    pictures();
    const at = await open(night("there", lined));
    await sees({ up_deg: 137, report: { pointing: ON_ORION } });
    expect(near().length).toBeGreaterThan(0);
    const [first] = near();
    const name = first!.querySelector("span")!.textContent!;
    await press(first!);
    // It is not in the finder's picture, and stays asked about through the next one all the same.
    await sees({ up_deg: 137, preview_seq: 8, report: { pointing: ON_ORION } });
    expect(headline()).toContain(name);
    expect(line()).toMatch(/ from M42\.$/);
    expect(first!.getAttribute("aria-pressed")).toBe("true");
    expect(at.told).toEqual([]);
    await tap("Stay on M42");
    expect([headline(), first!.getAttribute("aria-pressed")]).toEqual(["Orion Nebula M42", "false"]);
    await press(first!);
    await tap(/^Go to /);
    await waitFor(() => expect(at.told).toContain("POST /api/goto"));
  });
});

describe("the star that the eyepiece is lined up on", () => {
  const STARS: [number, number][] = [
    [628, 444],
    [828, 644],
  ];
  const refused = () => screen.queryByRole("alert")?.textContent;
  /** The first of them is tapped, so far down and to the right of where it was then the finder sees it since. */
  const drifted = (px: number, frame: number) =>
    sees({ preview_seq: frame, frame_id: frame, report: { detected: STARS.map(([x, y]) => [x + px, y]) } });
  const tapped = async () => {
    pictures();
    const at = await open(night("swung"));
    await tap("Align");
    await drifted(0, 7);
    await waitFor(() => expect(document.querySelector<HTMLElement>(".photo")!.style.transform).toContain("translate"));
    const [clientX, clientY] = drawn(...STARS[0]!);
    await act(async () => void fireEvent.click(document.querySelector(".touch")!, { clientX, clientY }));
    expect(headline()).toBe("This star?");
    return at;
  };

  it("is found again in every picture, as long as it is about where it was tapped", async () => {
    const at = await tapped();
    await drifted(4, 8);
    await drifted(8, 9);
    expect(headline()).toBe("This star?");
    await tap("Line up on this star");
    expect(at.told.at(-1)).toBe('POST /api/aim {"frame_id":9,"x":636,"y":444}');
  });

  it("is let go of once it has drifted on, for in the eyepiece it has, too", async () => {
    const at = await tapped();
    await drifted(8, 8);
    // Each picture is only a little further than the last, and all of them together too far.
    await drifted(16, 9);
    await passes(at, 4);
    await drifted(24, 10);
    await waitFor(() => expect(headline()).toBe("Line up the eyepiece"));
    expect(refused()).toBe("That star has moved on. Tap it again.");
    expect(at.told).toEqual([]);
  });

  it("may be hidden for a moment", async () => {
    const at = await tapped();
    await sees({ preview_seq: 8, frame_id: 8, report: { detected: [] } });
    expect(headline()).toBe("This star?");
    await drifted(2, 9);
    await passes(at, 4);
    await drifted(3, 10);
    expect([headline(), refused()]).toEqual(["This star?", undefined]);
  });

  it("is asked for anew by whoever has been on another step meanwhile", async () => {
    await tapped();
    await tap("Choose");
    await tap("Align");
    expect([headline(), refused()]).toEqual(["Line up the eyepiece", undefined]);
  });
});

describe("looking through a telescope that merely stands there", () => {
  it("can be done as soon as it knows where it points", async () => {
    const blind = (n: Recorded) => {
      stands(n);
      Object.assign(step(n, "first_solve"), { state: "not_done" });
    };
    const at = await open(night("swung", blind));
    expect((button("Look") as HTMLButtonElement).disabled).toBe(true);
    at.now = night("swung", stands);
    await waitFor(() => expect((button("Look") as HTMLButtonElement).disabled).toBe(false));
    await tap("Look");
    await sees({ report: { pointing: ON_ORION } });
    expect([headline(), line()]).toEqual(["In Orion", "47° up in the west. The stars drift through the view."]);
    expect(small()).toEqual(["Bigger steps", "Hold this spot"]);
    await tap("Hold this spot");
    expect(at.told).toEqual([GO]);
  });

  it("can be done from the first screen, on a phone that has just been taken up", async () => {
    await open(night("halted", lined), { begun: false });
    expect(headline()).toBe("Everything's up");
    await tap("Look");
    expect(headline()).toBe("Not following M42");
  });

  it("can be done where a move was stopped halfway, and goes on from there", async () => {
    // As far from M42 as it was from where it stood.
    const at = await open(
      night("going", (n) => {
        lined(n);
        n.session.goto = { state: "halted", target_id: "NGC 1976", correction: 0, reason: "the observer stopped it" };
        n.session.track = { wanted: false, state: "off", ended_reason: "stopped" };
        n.session.mount = { ...(n.session.mount as Body), moving: false };
        Object.assign(n.session.pointing as Body, { ra_deg: 10, dec_deg: 41 });
      }),
    );
    expect(headline()).toBe("Stopped");
    await tap("Look");
    expect(headline()).toBe("Standing still");
    expect(small()).toEqual(["Bigger steps", "Hold this spot", "Next target"]);
    expect((button("Move up") as HTMLButtonElement).disabled).toBe(false);
    await tap("Go to M42");
    expect(at.told).toContain('PUT /api/session {"target":"M42"}');
  });

  it("makes way for a move that somebody begins elsewhere", async () => {
    const at = await open(night("swung", stands));
    await tap("Look");
    expect(headline()).toBe("Standing still");
    at.now = night("going", lined);
    await waitFor(() => expect(headline()).toBe("Moving to M42"), { timeout: 3000 });
  });

  it("is what there is to see while it holds a spot, with nothing chosen, and once it has let go of that", async () => {
    const bare = (track: object) => (n: Recorded) => {
      stands(n);
      n.session.track = track;
    };
    const at = await open(night("there", bare({ wanted: true, state: "tracking", target: { id: "here" } })));
    expect(headline()).toBe("Holding this spot");
    at.answer["POST /api/track"] = () => (at.now = night("there", bare({ wanted: false, state: "off" }))).session;
    await tap("Stop following");
    await waitFor(() => expect(headline()).toBe("Standing still"));
  });

  it("says in its own words why it won't hold on there, or take a step", async () => {
    const at = await open(night("swung", stands));
    await tap("Look");
    at.refuse.push(["/api/track", 409, "here is not pointable: Sun guard"]);
    await tap("Hold this spot");
    expect(screen.getByRole("alert").textContent).toBe("The Sun is up, or too close to where it points.");
    at.refuse.push(["/api/mount/nudge", 409, "no path keeps clear of the Sun guard, minimum altitude and cable wind"]);
    await tap("Move up");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("It can't go any further that way."));
  });

  it("goes again where it was on its way to, though something else has been chosen since", async () => {
    const at = await open(
      night("halted", (n) => {
        lined(n);
        Object.assign(n.session.goto as Body, {
          state: "failed",
          reason: "failed after 5 corrections",
          error_arcsec: 900,
        });
        n.session.target = { ...(n.session.target as Body), id: "Mel 22", messier: "M45", common_names: ["Pleiades"] };
        n.session.mount = { ...(n.session.mount as Body), moving: false };
      }),
    );
    expect(headline()).toBe("Didn't reach M42");
    await tap("Try again");
    await waitFor(() => expect(at.told).toContain("POST /api/goto"));
    expect(at.told[0]).toBe('PUT /api/session {"target":"M42"}');
  });

  it("goes back to what the arrows have moved it off, where the console believes that it is there", async () => {
    const at = await open(
      night("there", (n) => {
        lined(n);
        const { ra_deg, dec_deg } = (n.session.track as Body).target as { ra_deg: number; dec_deg: number };
        Object.assign(n.session.pointing as Body, { ra_deg, dec_deg: dec_deg + 0.5 });
      }),
    );
    expect(headline()).toBe("Orion Nebula M42");
    await tap("Next target");
    await tap(/^Orion Nebula/);
    await tap("Go to M42");
    // Told to go to what it follows, it would stay where it is.
    const again = ['POST /api/track {"on":false}', 'POST /api/track {"on":true}'];
    await waitFor(() => expect(at.told).toEqual(['PUT /api/session {"target":"M42"}', ...again]));
  });

  it("holds a spot without taking the little that it gives then for somebody's hand", async () => {
    const at = await open(night("halted", lined));
    await tap("Look");
    const holding = (push?: object) =>
      night("there", (n) => {
        lined(n);
        const here = { ...((n.session.track as Body).target as Body), id: "here", messier: null, common_names: [] };
        Object.assign(n.session.track as Body, { target: here, ...(push != null && { push }) });
      });
    at.answer["POST /api/track"] = () => (at.now = holding({ state: "moving", at: at.now.session.time })).session;
    await tap("Hold this spot");
    expect(at.told.at(-1)).toBe(GO);
    await later(1500);
    expect(document.body.textContent).not.toMatch(/Moved by hand|Holding where you left it/);
    // Whoever pushes it later on is told so.
    await passes(at, 60, (n) =>
      Object.assign(n.session.track as Body, { push: { state: "moving", at: n.session.time } }),
    );
    await waitFor(() => expect(headline()).toBe("Moved by hand"));
  });

  it("stays at the eyepiece after it was told to stop following: what it was on is in there for a while yet", async () => {
    const at = await open(night("there", lined));
    at.answer["POST /api/track"] = () => (at.now = night("halted", lined)).session;
    await tap("Stop following");
    await waitFor(() => expect(headline()).toBe("Not following M42"));
    expect(small()).toEqual(["Hold this spot", "Next target"]);
    await tap("Go to M42");
    expect(at.told).toContain('PUT /api/session {"target":"M42"}');
  });
});

describe("pushing it by hand", () => {
  /** A night without motors, on which nothing has been chosen yet. */
  const unmoved = (n: Recorded) => {
    stands(n);
    n.session.mount = { connected: false };
    step(n, "first_solve").note = "Push-to only";
  };
  /** And then M42 is, which is so far from where the telescope points. */
  const off = (separation_deg: number) => (n: Recorded) => {
    unmoved(n);
    n.session.target = night("there").session.target;
    n.session.guidance = { class: "pointable", turn_deg: 29.3, tilt_deg: 27.4, separation_deg };
  };

  it("goes from the list to the eyepiece without a motor", async () => {
    const at = await open(night("swung", unmoved));
    at.answer["PUT /api/session"] = () => (at.now = night("swung", off(38))).session;
    await tap("Choose");
    await tap(/^Orion Nebula/);
    await tap("Push it to M42");
    expect(at.told).toEqual(['PUT /api/session {"target":"M42"}']);
    await waitFor(() => expect(headline()).toBe("Push it to M42"));
    expect(document.querySelector(".togo")!.textContent).toBe("29° right27° up");
    at.now = night("swung", off(1.4));
    await waitFor(() => expect([headline(), line()]).toEqual(["Nearly", "1.4° to go."]), { timeout: 3000 });
    at.now = night("swung", off(0.1));
    await waitFor(() => expect(headline()).toBe("On M42"), { timeout: 3000 });
    expect(line()).toMatch(/^Wings of light .* It drifts out in a minute or two\.$/);
    expect(button("Next target")).toBeTruthy();
    expect(at.told).toHaveLength(1);
    // The phone was put away, and has dropped the page meanwhile.
    cleanup();
    await open(at.now);
    expect(headline()).toBe("On M42");
  });

  it("is told the way with a camera on it as well, and then takes a photo", async () => {
    const camera = (far: number) =>
      night("star", (n) => {
        off(far)(n);
        n.imaging["focus"] = { unit: "px", record: { tonight: { value: 3, at: n.session.time - 60 } } };
        step(n, "imaging_focus").state = "done";
      });
    const chosen = camera(38);
    localStorage.setItem("finder.toward", JSON.stringify({ id: "NGC 1976", at: chosen.session.time - 60 }));
    const at = await open(chosen);
    expect(headline()).toBe("Push it to M42");
    at.now = camera(0.1);
    await waitFor(() => expect(headline()).toBe("On M42"), { timeout: 3000 });
    expect(small()).toEqual(["Next target"]);
    // Nobody looks into an eyepiece then, so there is no ring for what that shows, and no word about it.
    expect(document.querySelectorAll(".spots path.ring")).toHaveLength(1);
    expect(document.querySelectorAll(".spots circle.ring")).toHaveLength(0);
    expect(document.body.textContent).not.toMatch(/eyepiece|Wings of light/);
    await tap("New photo");
    await waitFor(() => expect(headline()).toBe("Pointed by hand"));
    expect(at.told.at(-1)).toMatch(/^POST \/api\/imaging\/frame/);
  });

  it("is still where somebody was going when the phone opens the page again, for the evening", async () => {
    const going = night("swung", off(1.4));
    const opened = async (id: string, ago: number) => {
      localStorage.setItem("finder.toward", JSON.stringify({ id, at: going.session.time - ago }));
      await open(going);
      const said = headline();
      cleanup();
      return said;
    };
    expect(await opened("NGC 1976", 1800)).toBe("Nearly");
    // The console keeps its target over the night. That alone says nothing about where somebody is going.
    expect(await opened("NGC 1976", 4 * 3600)).not.toBe("Nearly");
    // And something else has been chosen elsewhere since they set out.
    expect(await opened("NGC 2632", 1800)).not.toBe("Nearly");
  });

  it("can be broken off to look at whatever it points at", async () => {
    const at = await open(night("swung", unmoved));
    at.answer["PUT /api/session"] = () => (at.now = night("swung", off(38))).session;
    await tap("Choose");
    await tap(/^Orion Nebula/);
    await tap("Push it to M42");
    await waitFor(() => expect(headline()).toBe("Push it to M42"));
    expect(small()).toEqual(["Another target", "Look around"]);
    await tap("Look around");
    await sees({ report: { pointing: ON_ORION } });
    expect(headline()).toBe("Pointed by hand");
    // The way back to it is the wide button, and the phone doesn't take somebody there by itself.
    await later(1200);
    expect(headline()).toBe("Pointed by hand");
    expect(at.told).toHaveLength(1);
  });

  describe("by ear", () => {
    const blips = vi.fn();
    beforeEach(() => {
      blips.mockClear();
      const node = () => ({
        frequency: {},
        gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect: (to: unknown) => to,
        start: blips,
        stop() {},
      });
      const engine = { currentTime: 0, createOscillator: node, createGain: node };
      vi.stubGlobal("AudioContext", function () {
        return { ...engine, suspend: async () => {}, resume: async () => {}, close: async () => {} };
      });
    });
    afterEach(() => void Reflect.deleteProperty(document, "hidden"));
    /** Somebody pushes, and the finder camera sees how far it still is. */
    const pushing = async () => {
      const at = await open(night("swung", unmoved));
      at.answer["PUT /api/session"] = () => (at.now = night("swung", off(1.4))).session;
      await tap("Choose");
      await tap(/^Orion Nebula/);
      await tap("Push it to M42");
      await waitFor(() => expect(headline()).toBe("Nearly"));
      await tap("Sound");
      return at;
    };
    const beeps = async (ms: number) => {
      const before = blips.mock.calls.length;
      await later(ms);
      return blips.mock.calls.length - before;
    };

    it("beeps for as long as the finder sees where it is, and not on and on by what it saw last", async () => {
      await pushing();
      await sees({ report: { pointing: ON_ORION } });
      expect(await beeps(2000)).toBeGreaterThan(0);
      await later(1500);
      expect(await beeps(1500)).toBe(0);
      await sees({ preview_seq: 8, report: { pointing: ON_ORION } });
      expect(await beeps(1500)).toBeGreaterThan(0);
    });

    it("goes on in a pocket, where a page without it is told nothing more", async () => {
      const shut = vi.fn();
      vi.stubGlobal("EventSource", function () {
        return { addEventListener() {}, close: shut };
      });
      await pushing();
      const hide = async (hidden: boolean) => {
        Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
        await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
      };
      await hide(true);
      expect(shut).not.toHaveBeenCalled();
      await hide(false);
      await tap("Sound");
      await hide(true);
      expect(shut).toHaveBeenCalled();
    });
  });

  it("has nothing to press that would need a motor", async () => {
    await open(night("swung", unmoved));
    await tap("Look");
    await sees({ report: { pointing: ON_ORION } });
    expect([headline(), line()]).toEqual(["Pointed by hand", "In Orion, 47° up. The stars drift through."]);
    expect(screen.queryByRole("button", { name: /^Move |^Hold|^Stop/ })).toBeNull();
    await tap("M42, Orion Nebula");
    expect(button("Push it to M42")).toBeTruthy();
  });
});
