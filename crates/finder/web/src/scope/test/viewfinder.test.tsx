// The viewfinder, against a console whose telescope and camera do what they are told: somebody frames a target with a
// finger, and what the console hears of it has to be right, in the right order, and never in the middle of a photo.
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ImagingFrame, ImagingSolve, ObservingSession, Target } from "../../api";
import { button, fresh, headline, later, night, open, press, stop, tap, type Body, type Recorded } from "./page";

fresh();
beforeEach(() => {
  // A picture is here at once, and has its size.
  vi.stubGlobal("Image", function () {
    const img = document.createElement("img");
    for (const [side, size] of Object.entries({ naturalWidth: 618, naturalHeight: 411 }))
      Object.defineProperty(img, side, { value: size });
    setTimeout(() => img.dispatchEvent(new Event("load")));
    return img;
  });
});
// Whatever the page was just waiting for ends with it, before the next one is opened.
afterEach(() => later(150));

/** 8:35 PM on a December evening by the sea, with M42 well up. */
const T = Date.UTC(2026, 11, 23, 1, 35) / 1000;
const M42 = { ra_deg: 83.81867, dec_deg: -5.38967 };
/** So many of the console's seconds go by in one. */
const FAST = 10;
const SCALE = 0.00061;

interface Rig {
  /** The camera looks so many arcminutes north of where the finder thinks it does, until a photo has told. */
  beside?: number;
  edit?: (n: Recorded) => void;
}
/** M42 is followed, and nothing has been photographed. */
function rig({ beside = 0, edit }: Rig) {
  const began = performance.now();
  const clock = () => T + ((performance.now() - began) / 1000) * FAST;
  const first = night("runEnded", (n) => {
    n.session["site"] = { lat_deg: 35, lon_deg: -75 };
    n.session["motion"] = { by: "page", tool: "goto", since: T - 600 };
    Object.assign(n.imaging, { run: null, stack: null, frame: undefined, solve: undefined });
    n.imaging["focus"] = { unit: "px", record: { tonight: { value: 3, at: T } } };
    for (const it of (n.setup as { steps: Body[] }).steps) if (it["id"] === "imaging_focus") it["state"] = "done";
    edit?.(n);
  });
  const s = first.session as unknown as ObservingSession & { time: number };
  const v = first.imaging as {
    frame?: ImagingFrame;
    solve?: ImagingSolve;
    settings: { exposure_ms: number };
    relation: { last: object };
    run: unknown;
  };
  const home = structuredClone(night("runEnded").session["target"]) as Target;
  const it = {
    s,
    v,
    first,
    told: [] as string[],
    /** What the next moves come to, if not to their end. */
    fails: null as string | null,
    /** Photos shorter than ten seconds show too few stars. */
    faint: false,
    /** Somebody else has the camera take a photo. */
    begins: (seconds: number) => expose(seconds * 1000, 90),
  };
  let [due, off, known, early, id] = [[] as [at: number, what: () => void][], beside, false, false, 40];
  const after = (seconds: number, what: () => void) => due.push([clock() + seconds, what]);
  /** Whatever was to happen by now has happened. */
  const live = () => {
    s.time = clock();
    s.pointing = { ...s.pointing!, seq: Math.floor(clock()) };
    const now = due.filter(([at]) => at <= clock()).sort(([a], [b]) => a - b);
    due = due.filter((one) => !now.includes(one));
    for (const [, what] of now) what();
  };
  const exposing = () => v.frame?.state === "exposing";
  const no = (error: string) => new Response(JSON.stringify({ error }), { status: 409 });
  const body = () => JSON.parse(/{.*}$/.exec(it.told.at(-1)!)?.[0] ?? "{}") as Body;
  /** What the console makes of a name: a target, or a place beside it or anywhere. */
  const named = (name: string): Target => {
    if (name === "M42") return home;
    const place = { ...home, id: name, messier: null, common_names: [] };
    const out = /^(\d+)h(\d+)m([\d.]+)s ([+-])(\d+)d(\d+)m(\d+)s$/.exec(name);
    if (out != null) {
      const [h, m, sec, , d, min, arc] = out.slice(1).map(Number) as number[];
      const dec = d! + min! / 60 + arc! / 3600;
      return { ...place, ra_deg: 15 * (h! + m! / 60 + sec! / 3600), dec_deg: out[4] === "-" ? -dec : dec };
    }
    const [east, north] = ["EW", "NS"].map((ways) => {
      const [, minutes, way] = new RegExp(`([\\d.]+)' ([${ways}])`).exec(name) ?? ["", "0", ways[0]];
      return Number(minutes) * (way === ways[0] ? 1 : -1);
    }) as [number, number];
    const ra_deg = M42.ra_deg + east / 60 / Math.cos((M42.dec_deg * Math.PI) / 180);
    return { ...place, ra_deg, dec_deg: M42.dec_deg + north / 60 };
  };
  const arrive = () => {
    const [target, reason] = [s.target!, it.fails];
    s.goto = { ...s.goto!, state: reason != null ? "failed" : "done", reason, target_id: target.id };
    if (reason != null) return;
    s.pointing = { ...s.pointing!, ra_deg: target.ra_deg, dec_deg: target.dec_deg };
    early = true;
    if (s.track?.wanted) after(1, () => (s.track = { ...s.track!, state: "tracking" }));
  };
  const go = () => {
    s.goto = { state: "slewing", correction: 0, target_id: s.target!.id } as unknown as typeof s.goto;
    s.motion = { by: "page", tool: "goto", since: clock() };
    after(3, arrive);
  };
  const expose = (exposure_ms: number, number = (id += 1)) => {
    v.frame = {
      id: number,
      state: "exposing",
      purpose: "frame",
      exposure_ms,
      requested_at: clock(),
      width: 1236,
      height: 822,
    };
    const preview = `/api/imaging/frames/${number}/preview.jpg`;
    after(exposure_ms / 1000 + 1, () => (v.frame = { ...v.frame!, state: "saved", preview }));
  };
  const matched = (frame: ImagingFrame) => {
    const [{ ra_deg, dec_deg }, frame_id] = [s.pointing!, frame.id];
    if (it.faint && frame.exposure_ms < 10_000)
      return (v.solve = { frame_id, state: "failed", reason: "too_few_stars" } as ImagingSolve);
    const cd_deg = [
      [-SCALE, 0],
      [0, -SCALE],
    ];
    v.solve = { frame_id, state: "solved", ra_deg, dec_deg: dec_deg + off / 60, cd_deg } as ImagingSolve;
    // Only of a telescope that has stood still for a while it is believed, and the first one comes too soon for that.
    known ||= !early;
    v.relation.last = { frame_id, outcome: early ? "moving" : "measured" };
    early = false;
  };
  const answer: Record<string, () => unknown> = {
    "/api/session": () => (live(), s),
    "/api/imaging": () => (live(), v),
    "PUT /api/session": () => {
      const name = body()["target"] as string | null;
      const target = name != null ? named(name) : null;
      if (target?.id !== s.target?.id) s.goto = undefined as unknown as typeof s.goto;
      s.target = target;
      return s;
    },
    "POST /api/goto": () => (go(), {}),
    "POST /api/stop": () => {
      due = [];
      s.goto = { ...s.goto!, state: "halted" };
      s.track = { ...s.track!, wanted: false, state: "off", ended_reason: "stopped" };
      s.mount = { ...s.mount!, moving: false };
      return { stopped: true, acknowledged: true };
    },
    "POST /api/track": () => {
      const { on, here } = body();
      if (on !== true) {
        s.track = { wanted: false, state: "off", ended_reason: "stopped", target: s.track!.target! };
        if (known) off = 0;
        return s;
      }
      const moves = s.goto?.state === "slewing";
      s.track = { wanted: true, state: "armed", target: here ? named("here") : s.target! };
      if (here) s.track.here = { ...M42, constellation: { abbr: "Ori", name: "Orion" } } as typeof s.track.here;
      // Told where the camera looks since it was here, it goes there again by that.
      if (!moves && !here && known && beside > 0) go();
      else if (!moves) s.track.state = "tracking";
      return s;
    },
    "PUT /api/imaging/settings": () => {
      if (exposing()) return no("an exposure is in progress");
      Object.assign(v.settings, body());
      return v;
    },
    "POST /api/imaging/frame": () => {
      if (exposing()) return no("an exposure is already in progress");
      expose(v.settings.exposure_ms);
      return v;
    },
    "POST /api/imaging/solve": () => {
      const frame = v.frame!;
      v.solve = { frame_id: frame.id, state: "solving" } as ImagingSolve;
      after(1, () => matched(frame));
      return v;
    },
    "POST /api/imaging/run": () => {
      if (exposing()) return no("an exposure is in progress");
      v.run = { ...(night("runSlewing").imaging["run"] as object), started_at: clock() };
      return v;
    },
  };
  return { it, answer };
}

/** The page, following that night, and what goes on there. */
async function look(options: Rig = {}) {
  const { it, answer } = rig(options);
  const at = await open(it.first, { answer });
  // What it is told moves the telescope above.
  it.told = at.told;
  return Object.assign(it, { refuse: at.refuse, answer: at.answer });
}

const line = () => document.querySelector("header.say p")?.textContent;
const refused = () => screen.queryByRole("alert")?.textContent;
const shown = () => document.querySelector(".through .photo img")?.getAttribute("src");
const small = () => [...document.querySelectorAll(".others button")].map((b) => b.textContent);
const main = () => document.querySelector("footer.act button")?.textContent;
/** What it said and offered, from the top down. */
const said = () => [headline(), line(), main(), small()];
/** A finger on the picture: down, along these places, and up. */
async function finger(places: [number, number][], up = true) {
  const picture = document.querySelector(".through")!;
  const at = ([clientX, clientY]: [number, number]) => ({ clientX, clientY, isPrimary: true, button: 0, pointerId: 1 });
  await act(async () => void fireEvent.pointerDown(picture, at(places[0]!)));
  for (const place of places.slice(1)) await act(async () => void fireEvent.pointerMove(picture, at(place)));
  if (up) await act(async () => void fireEvent.pointerUp(picture, at(places.at(-1)!)));
}
/** Down the screen by so many pixels, once it is plain that it means to. */
const drag = (down: number, up = true) =>
  finger(
    [
      [200, 200],
      [200, 214],
      [200, 214 + down],
    ],
    up,
  );
/** The step at the top, which is where a hand opens it. */
async function shoot() {
  await tap("Choose");
  await tap("Shoot");
}
const framing = () => waitFor(() => expect(line()).toBe("Drag the picture to frame it."));
const PHOTO = ["POST /api/imaging/frame", "POST /api/imaging/solve"];
/** What a finger that goes fifty pixels down the phone comes to: there the photo lies on its side, with its right down. */
const DOWN = "M42 5' E";

describe("the viewfinder", () => {
  it("comes up by itself once the telescope stands on a target, and takes a photo only for a hand", async () => {
    const { told } = await look();
    expect(said()).toEqual(["On M42", "Take a new photo to frame it.", "Photograph M42", ["New photo"]]);
    await later(1200);
    expect(told).toEqual([]);
    await shoot();
    await framing();
    expect(told).toEqual(PHOTO);
    // Opened again, it has one of here.
    await shoot();
    await later(600);
    expect(told).toHaveLength(2);
    await tap("New photo");
    await waitFor(() => expect(told).toHaveLength(4));
  });

  it("moves the picture with a finger, and the telescope once that is wanted", async () => {
    const { told, s } = await look();
    await shoot();
    await framing();
    const before = shown();
    // A tap, or a finger that was not quite still, moves nothing.
    await finger([
      [200, 200],
      [206, 208],
    ]);
    expect(headline()).toBe("On M42");
    await drag(50);
    expect(said()).toEqual(["Like this?", undefined, "Move it there", ["Put it back"]]);
    expect(told).toHaveLength(2);
    await tap("Put it back");
    expect(headline()).toBe("On M42");

    await drag(50);
    told.length = 0;
    await tap("Move it there");
    expect([headline(), stop() != null, shown()]).toEqual(["Moving it there", true, before]);
    await waitFor(() => expect(headline()).toBe("M42, as you framed it"));
    // It takes hold with a little swing, and the photo of what has come of it waits for that.
    expect(told).toEqual([`PUT /api/session {"target":"${DOWN}"}`, "POST /api/goto", 'POST /api/track {"on":true}']);
    expect(document.querySelector(".plate")?.textContent).toMatch(/^Camera\. Next picture in \d+ s$/);
    expect(s.target?.id).toBe(DOWN);
    await waitFor(() => expect(shown()).not.toBe(before));
    await waitFor(() => expect(told.slice(3)).toEqual(PHOTO));
    expect(small()).toEqual(["New photo", "Middle again"]);

    // Whatever leads to M42 tonight goes there, and so does a photograph of it.
    await tap("Choose");
    await press(screen.getByRole("button", { name: /^Orion Nebula/ }));
    await tap("Choose M42");
    expect(screen.getByText("Camera frame, as you framed it")).toBeTruthy();
    told.length = 0;
    await tap("Go there first");
    await waitFor(() => expect(told[0]).toBe(`PUT /api/session {"target":"${DOWN}"}`));
    await waitFor(() => expect(headline()).toBe("M42, as you framed it"));
    told.length = 0;
    await tap("Middle again");
    await waitFor(() => expect(headline()).toBe("On M42"));
    expect(told[0]).toBe('PUT /api/session {"target":"M42"}');
  });

  it("brings the target into the middle once it is there, where it was sent there from here", async () => {
    const { told, s } = await look({ beside: 66, edit: (n) => (n.session["target"] = null) });
    s.track = { wanted: false, state: "off" };
    await tap("Choose");
    await press(screen.getByRole("button", { name: /^Orion Nebula/ }));
    await tap("Choose M42");
    await tap("Go there first");
    await waitFor(() => expect([headline(), line()]).toEqual(["Centring M42", "1.1° off."]));
    expect(small()).toEqual([]);
    await framing();
    expect(headline()).toBe("On M42");
    expect(told).toEqual([
      'PUT /api/session {"target":"M42"}',
      "POST /api/goto",
      'POST /api/track {"on":true}',
      // The first one is too early for the console to believe where the camera looks, and is matched all the same.
      ...PHOTO,
      ...PHOTO,
      // Following it, the console would keep that to itself.
      'POST /api/track {"on":false}',
      'POST /api/track {"on":true}',
      ...PHOTO,
    ]);
  });

  it("only says how far off it is where nobody here has sent it there", async () => {
    const { told } = await look({ beside: 12 });
    await shoot();
    await waitFor(() => expect(line()).toBe("12′ off the middle. A photograph centres it."));
    await later(1500);
    expect(told).toEqual(PHOTO);
  });
});

describe("a move that comes to nothing", () => {
  const dragged = async () => {
    const it = await look();
    await shoot();
    await framing();
    await drag(50);
    it.told.length = 0;
    return it;
  };

  it("is taken back when it is turned down, and the picture stays as it was dragged", async () => {
    const { told, s, refuse } = await dragged();
    refuse.push(["/api/goto", 409, "no path keeps clear of the Sun"]);
    await tap("Move it there");
    await waitFor(() => expect(refused()).toMatch(/^There's no way there that keeps clear of the Sun/));
    expect(said().slice(0, 1).concat(said().slice(2))).toEqual(["Like this?", "Move it there", ["Put it back"]]);
    expect(told).toEqual([
      `PUT /api/session {"target":"${DOWN}"}`,
      "POST /api/goto",
      'PUT /api/session {"target":"M42"}',
    ]);
    expect(s.target?.messier).toBe("M42");
  });

  it("leaves the target chosen that it was on, and says why it is no longer followed", async () => {
    const it = await dragged();
    it.fails = "failed after 3 corrections";
    await tap("Move it there");
    await waitFor(() => expect(refused()).toBe("It couldn't get any closer."));
    expect(it.told.slice(3)).toEqual(['PUT /api/session {"target":"M42"}', 'POST /api/track {"on":false}']);
    await waitFor(() => expect([headline(), main()]).toEqual(["Not following M42", "Go to M42"]));
  });

  it("can be stopped like any other", async () => {
    const it = await dragged();
    await tap("Move it there");
    await waitFor(() => expect(it.told).toContain('POST /api/track {"on":true}'));
    await press(stop()!);
    await waitFor(() => expect(it.told).toContain("POST /api/stop"));
    await waitFor(() => expect([headline(), main()]).toEqual(["Not following M42", "Go to M42"]));
    expect([refused(), it.s.target?.messier]).toEqual([undefined, "M42"]);
  });
});

describe("the camera, while a photo is on its way", () => {
  /** Somebody in the chat has just begun one, and the page has not heard of it yet. */
  const taken = async (options?: Rig) => {
    const it = await look(options);
    it.begins(15);
    return it;
  };
  const waits = async (it: Awaited<ReturnType<typeof look>>, order: RegExp) => {
    await later(700);
    expect(it.told.filter((t) => order.test(t))).toEqual([]);
    await waitFor(() => expect(it.told.some((t) => order.test(t))).toBe(true));
    expect([it.v.frame?.state, refused()]).toEqual(["saved", undefined]);
  };

  it("is waited for by a photograph, whose button is busy meanwhile and no Stop", async () => {
    const it = await taken();
    await tap("Photograph M42");
    expect([stop(), button("Photograph M42").getAttribute("aria-busy")]).toEqual([null, "true"]);
    await waits(it, /imaging\/run/);
  });

  it("is waited for by its focus", async () => {
    const it = await taken();
    await tap("Focus");
    await tap(/^(Start focusing|Focus again)$/);
    await waits(it, /imaging\/focus/);
  });

  it("is waited for by another length of its photos, and by the photo that shows what comes of that", async () => {
    const it = await taken();
    await shoot();
    await tap(/^Each photo/);
    await tap(/^Seconds for each photo/);
    const field = screen.getByRole("textbox", { name: "Seconds for each photo" });
    await act(async () => void fireEvent.change(field, { target: { value: "2" } }));
    await act(async () => void fireEvent.keyDown(field, { key: "Enter" }));
    await waits(it, /imaging\/settings/);
    it.told.length = 0;
    await waitFor(() => expect(it.told).toEqual(PHOTO));
    expect(it.v.frame?.exposure_ms).toBe(2000);
  });

  it("is waited for again when somebody else was quicker", async () => {
    const { told, refuse } = await look();
    refuse.push(["/api/imaging/run", 409, "an exposure is in progress"]);
    await tap("Photograph M42");
    await waitFor(() => expect(told.filter((t) => t.includes("/imaging/run"))).toHaveLength(2));
    expect(refused()).toBeUndefined();
  });

  it("is not waited for once it should have been here long ago", async () => {
    const it = await look();
    it.begins(600);
    Object.assign(it.v.frame!, { exposure_ms: 1000, requested_at: it.s.time - 60 });
    await tap("Photograph M42");
    // The console gives it up by itself after two and a half minutes.
    await waitFor(() => expect(refused()).toBe("The camera is silent. Check its cables, then try again in 2 min."));
    expect(it.told).toEqual([]);
  });

  it("does not come between a finger and the picture it holds", async () => {
    const it = await look();
    await shoot();
    await framing();
    const before = shown();
    await drag(50, false);
    it.begins(1);
    await waitFor(() => expect(it.v.frame?.state).toBe("saved"));
    await later(600);
    expect([headline(), shown()]).toEqual(["Like this?", before]);
    await act(async () => void fireEvent.pointerUp(document.querySelector(".through")!, { pointerId: 1 }));
    expect([headline(), shown()]).toEqual(["Like this?", before]);
    // Where that one points nobody knows yet, and whoever has had it taken may still ask.
    await tap("Put it back");
    await waitFor(() => expect(shown()).toBe("/api/imaging/frames/90/preview.jpg"));
    await waitFor(() => expect(it.told).toHaveLength(3));
    await framing();
  });
});

describe("a spot that has no name", () => {
  const drifting = (n: Recorded) => {
    Object.assign(n.session, { target: null, goto: undefined, track: { wanted: false, state: "off" } });
    n.session["pointing"] = { ...(n.session["pointing"] as Body), ...M42 };
    n.session.time = T;
  };

  it("is held on a tap, and photographed by its place in the sky", async () => {
    const it = await look({ edit: drifting });
    expect(main()).toBe("Choose M42");
    await tap("Shoot");
    await waitFor(() =>
      expect(said()).toEqual([
        "Standing still",
        "The stars drift through the picture.",
        "Hold this spot",
        ["New photo"],
      ]),
    );
    await waitFor(() => expect(it.told).toEqual(PHOTO));
    await tap("Hold this spot");
    await waitFor(() => expect(headline()).toBe("On this spot"));
    expect(line()).toMatch(/^In Orion, \d+° up in the south\.$/);
    // What the last photo has shown has drifted on since.
    await waitFor(() => expect(it.told.slice(2)).toEqual(['POST /api/track {"on":true,"here":true}', ...PHOTO]));
    it.told.length = 0;
    await tap("Photograph this spot");
    await waitFor(() => expect(it.told).toHaveLength(2));
    expect(it.told[0]).toBe('PUT /api/session {"target":"05h35m16.5s -05d23m23s"}');
    expect(it.told[1]).toMatch(/^POST \/api\/imaging\/run \{"duration_s":7200/);
  });

  it("is wherever the telescope was stopped on its way, once somebody goes on from there", async () => {
    const far = (n: Recorded) => {
      drifting(n);
      (n.session["pointing"] as Body)["ra_deg"] = 60;
    };
    const it = await look({ edit: far });
    await tap("Choose M42");
    await tap("Go there first");
    // On a long way there is a map to look at.
    await waitFor(() => expect(headline()).toBe("Moving to M42"));
    await press(stop()!);
    await waitFor(() => expect(headline()).toMatch(/^Stopped/));
    it.told.length = 0;
    await tap("Shoot");
    await waitFor(() => expect([headline(), main()]).toEqual(["Standing still", "Hold this spot"]));
    await waitFor(() => expect(it.told).toEqual(PHOTO));
  });
});

describe("a photo with too few stars in it", () => {
  it("leads to longer ones with one tap", async () => {
    const it = await look();
    it.faint = true;
    await shoot();
    await waitFor(() =>
      expect(said()).toEqual([
        "Too few stars in this photo",
        "Longer ones show more of them.",
        "Take 2 s photos",
        ["Photograph anyway"],
      ]),
    );
    it.told.length = 0;
    await tap("Take 2 s photos");
    await waitFor(() => expect(it.told).toEqual(['PUT /api/imaging/settings {"exposure_ms":2000}', ...PHOTO]));
    await waitFor(() => expect(main()).toBe("Take 5 s photos"));
  });
});

describe("where the viewfinder gives way, and where it comes back", () => {
  /** M42 was photographed, and that has ended a few minutes ago. */
  const done = (n: Recorded) => {
    const { run, stack } = night("runEnded").imaging as { run: { ended: Body }; stack: Body };
    Object.assign(run, { started_at: T - 4000, ended: { ...run.ended, reason: "duration_limit", at: T - 300 } });
    n.session["motion"] = { by: "page", tool: "imaging_run", since: T - 4000 };
    Object.assign(n.imaging, { run, stack: { ...stack, state: "ended", stacked: 40 } });
  };

  it("gives way to a photograph that somebody begins elsewhere", async () => {
    const it = await look();
    await shoot();
    await framing();
    it.v.run = { ...(night("runSlewing").imaging["run"] as object), started_at: T };
    await waitFor(() => expect(headline()).toBe("Moving to M42"));
    expect(location.hash).toBe("");
  });

  it("comes after a photograph that has ended with a tap on Shoot again, and says above how that has gone", async () => {
    const it = await look({ edit: done });
    expect(headline()).toBe("M42 is done");
    await tap("Shoot again");
    await framing();
    expect([it.told, main()]).toEqual([PHOTO, "Photograph M42"]);
    // Its own screen has been up, so that is no news here.
    expect(screen.queryByRole("button", { name: "M42 is done" })).toBeNull();
  });

  it("comes up by itself once somebody has sent the telescope somewhere else after that", async () => {
    const it = await look({ edit: done });
    const to = "M42 30' E";
    const target = { ...it.s.target!, id: to, messier: null };
    it.s.target = target;
    it.s.goto = { ...it.s.goto!, target_id: to };
    it.s.track = { wanted: true, state: "tracking", target };
    it.s.motion = { by: "mcp", tool: "goto", since: it.s.time };
    await waitFor(() =>
      expect(said()).toEqual(["M42, as you framed it", undefined, "Photograph M42", ["New photo", "Middle again"]]),
    );
    expect(it.told).toEqual([]);
  });
});
