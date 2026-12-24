// A telescope and a camera that do what the page tells them, for tests of the viewfinder: moves take their time and end
// somewhere, photos come in, and a match says where the camera really looks.
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";
import type { ImagingFrame, ImagingSolve, ObservingSession, Target } from "../api";
import { headline, later, night, open, press, tap, type Body, type Recorded } from "./page";

/** For each test: a picture is here at once and has its size, and what the page was just waiting for ends with the test. */
export function pictures() {
  beforeEach(() => {
    vi.stubGlobal("Image", function () {
      const img = document.createElement("img");
      for (const [side, size] of Object.entries({ naturalWidth: 618, naturalHeight: 411 }))
        Object.defineProperty(img, side, { value: size });
      setTimeout(() => img.dispatchEvent(new Event("load")));
      return img;
    });
  });
  afterEach(() => later(150));
}

/** 8:35 PM on a December evening by the sea, with M42 well up. */
export const T = Date.UTC(2026, 11, 23, 1, 35) / 1000;
export const M42 = { ra_deg: 83.81867, dec_deg: -5.38967 };
/** So many of the console's seconds go by in one. */
const FAST = 10;
const SCALE = 0.00061;

export interface Rig {
  /** The camera looks so many arcminutes north of where the finder thinks it does, until a photo has told. */
  beside?: number;
  edit?: (n: Recorded) => void;
}
/** M42 is followed, and nothing has been photographed. */
function rig({ beside = 0, edit }: Rig) {
  const began = performance.now();
  const clock = () => T + ((performance.now() - began) / 1000) * FAST;
  const first = night("runEnded", (n) => {
    n.session.time = T;
    n.session["site"] = { lat_deg: 35, lon_deg: -75 };
    n.session["motion"] = { by: "page", tool: "goto", since: T - 600 };
    Object.assign(n.imaging, { run: null, stack: null, frame: undefined, solve: undefined });
    n.imaging["focus"] = { unit: "px", record: { tonight: { value: 3, at: T } } };
    for (const it of (n.setup as { steps: Body[] }).steps) if (it["id"] === "imaging_focus") it["state"] = "done";
    edit?.(n);
  });
  const s = first.session as unknown as ObservingSession & { time: number };
  const v = first.imaging as {
    state: string;
    frame?: ImagingFrame;
    solve?: ImagingSolve;
    settings: { exposure_ms: number };
    relation: { last: object };
    run: unknown;
    stack: unknown;
  };
  const home = structuredClone(night("runEnded").session["target"]) as Target;
  const it = {
    s,
    v,
    first,
    told: [] as string[],
    /** How many seconds a move takes. */
    takes: 3,
    /** What the next moves come to, if not to their end. */
    fails: null as string | null,
    /** Photos shorter than ten seconds show too few stars. */
    faint: false,
    /**
     * What takes until the test lets it end. `later match`: of every photo but the first after a move. `pointing`: nothing
     * new is heard of where the telescope points.
     */
    kept: null as "match" | "later match" | "pointing" | "run" | null,
    /** Somebody else has the camera take a photo. It takes so many seconds, or until the test has it arrive. */
    begins: (seconds = 3600) => expose(seconds * 1000),
    arrives: () => arrives(v.frame!.id),
    /** A photograph begins, and has the telescope go to its target. */
    photographs: () => {
      v.run = { ...(night("runSlewing").imaging["run"] as object), started_at: clock() };
      s.track = { wanted: true, state: "armed", target: s.target! };
      go();
    },
  };
  let [due, off, known, early, id] = [[] as [at: number, what: () => void][], beside, false, false, 40];
  const after = (seconds: number, what: () => void) => due.push([clock() + seconds, what]);
  /** Whatever was to happen by now has happened. */
  const live = () => {
    s.time = clock();
    if (it.kept !== "pointing") s.pointing = { ...s.pointing!, seq: Math.floor(clock()), time: clock() };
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
    after(it.takes, arrive);
  };
  const expose = (exposure_ms: number) => {
    const number = (id += 1);
    v.frame = {
      id: number,
      state: "exposing",
      purpose: "frame",
      exposure_ms,
      requested_at: clock(),
      width: 1236,
      height: 822,
    };
    after(exposure_ms / 1000 + 1, () => arrives(number));
  };
  const arrives = (id: number) => {
    if (v.frame?.id === id) v.frame = { ...v.frame, state: "saved", preview: `/api/imaging/frames/${id}/preview.jpg` };
  };
  const matched = (frame: ImagingFrame): unknown => {
    if (it.kept === "match" || (it.kept === "later match" && !early)) return after(1, () => matched(frame));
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
      if (frame.state === "aborted") return no("the latest imaging frame was not saved");
      v.solve = { frame_id: frame.id, state: "solving" } as ImagingSolve;
      after(1, () => matched(frame));
      return v;
    },
    "POST /api/imaging/run": async () => {
      if (exposing()) return no("an exposure is in progress");
      while (it.kept === "run") await new Promise((then) => setTimeout(then, 20));
      it.photographs();
      return v;
    },
  };
  return { it, answer };
}

/** The page, following that night, and what goes on there. */
export async function look(options: Rig = {}) {
  const { it, answer } = rig(options);
  const at = await open(it.first, { answer });
  // What it is told moves the telescope above.
  it.told = at.told;
  return Object.assign(it, { at, refuse: at.refuse, answer: at.answer });
}

export const line = () => document.querySelector("header.say p:not([aria-hidden])")?.textContent;
export const refused = () => screen.queryByRole("alert")?.textContent;
export const shown = () => document.querySelector(".through .photo img")?.getAttribute("src");
export const small = () => [...document.querySelectorAll(".others button")].map((b) => b.textContent);
export const main = () => document.querySelector("footer.act button")?.textContent;
/** What it said and offered, from the top down. */
export const said = () => [headline(), line(), main(), small()];
/** A finger on the picture: down, along these places, and up. */
export async function finger(places: [number, number][], up = true) {
  const picture = document.querySelector(".through")!;
  const at = ([clientX, clientY]: [number, number]) => ({ clientX, clientY, isPrimary: true, button: 0, pointerId: 1 });
  await act(async () => void fireEvent.pointerDown(picture, at(places[0]!)));
  for (const place of places.slice(1)) await act(async () => void fireEvent.pointerMove(picture, at(place)));
  if (up) await act(async () => void fireEvent.pointerUp(picture, at(places.at(-1)!)));
}
/** Down the screen by so many pixels, once it is plain that it means to. */
export const drag = (down: number, up = true) =>
  finger(
    [
      [200, 200],
      [200, 214],
      [200, 214 + down],
    ],
    up,
  );
/** Choose M42 from the list, and go there without a photograph. */
export async function goThere() {
  await tap("Choose");
  await press(screen.getByRole("button", { name: /^Orion Nebula/ }));
  await tap("Choose M42");
  await tap("Go there first");
}
/** The step at the top, which is where a hand opens it. */
export async function shoot() {
  await tap("Choose");
  await tap("Shoot");
}
export const framing = () => waitFor(() => expect(line()).toBe("Drag the picture to frame it."));
export const PHOTO = ["POST /api/imaging/frame", "POST /api/imaging/solve"];
/** What a finger that goes fifty pixels down the phone comes to: there the photo lies on its side, with its right down. */
export const DOWN = "M42 5' E";
