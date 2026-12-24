import { describe, expect, it } from "vitest";
import type { ImagingFrame, ImagingSolve, Target } from "./api";
import type { Facts, View } from "./guide";
import nights from "./test/nights.json";
import {
  beside,
  captionOf,
  cutShort,
  drags,
  due,
  inFlight,
  longer,
  nearby,
  off,
  photoOn,
  photos,
  spotOf,
  trip,
  UNSEEN,
  aimView,
  type Dragged,
  type Photos,
  type Viewed,
} from "./viewfinder";
import { clock } from "./words";

type Name = keyof typeof nights;
function recorded(name: Name, change: (f: Facts) => void = () => {}): Facts {
  const night = structuredClone(nights[name]) as unknown as Omit<Facts, "online" | "now">;
  const f: Facts = { ...night, online: true, now: night.session?.time ?? 0 };
  change(f);
  return f;
}
/** The telescope stands on M42 and follows it, on a camera night that was recorded from the simulator. */
const facts = (change: (f: Facts) => void = () => {}) =>
  recorded("runEnded", (f) => {
    const { state, camera, settings, relation, status } = f.imaging!;
    f.imaging = { state, camera, settings, relation, status };
    Object.assign(
      f.setup!.steps.find((s) => s.id === "imaging_focus")!,
      { state: "skipped" },
    );
    change(f);
  });
/** The same telescope on its way. */
const onTheWay = (f: Facts) => {
  f.session!.goto = { ...f.session!.goto!, state: "slewing" };
};
const M42 = { ra_deg: 83.81867, dec_deg: -5.38967 };
const CD = [
  [-0.00061, -3e-5],
  [3e-5, -0.00061],
];

/** A photo of five seconds that is in, begun ten seconds ago. */
const photo = (f: Facts, id: number, edit: Partial<ImagingFrame> = {}): ImagingFrame => ({
  id,
  state: "saved",
  purpose: "frame",
  exposure_ms: 5000,
  requested_at: f.now - 10,
  width: 1236,
  height: 822,
  preview: `/api/imaging/frames/${id}/preview.jpg`,
  ...edit,
});
/** Its match: so many arcminutes north of M42. */
const match = (id: number, north = 0, edit: Partial<ImagingSolve> = {}) =>
  ({
    frame_id: id,
    state: "solved",
    ...M42,
    dec_deg: M42.dec_deg + north / 60,
    cd_deg: CD,
    ...edit,
  }) as ImagingSolve;
const no = (id: number, reason: string) => ({ frame_id: id, state: "failed", reason }) as ImagingSolve;

/** The same moment with a photo in, and with what its match says. */
const withPhoto = (f: Facts, frame: ImagingFrame | null, solve?: ImagingSolve): Facts => ({
  ...f,
  imaging: { ...f.imaging!, frame: frame ?? undefined, solve },
});
/** The night as a page has it that was open all the while. */
const watched = (f: Facts, before: Photos = photos(UNSEEN, { ...f, now: f.now - 600 })): Viewed => ({
  ...f,
  photos: photos(before, f),
  aiming: null,
  trip: trip(null, f),
});
const ready = (edit?: (f: Facts) => void, north = 0) => {
  const f = facts(edit);
  return watched(withPhoto(f, photo(f, 5), match(5, north)));
};
const later = (f: Facts, seconds: number, edit: (f: Facts) => void = () => {}): Facts => {
  const next = { ...structuredClone(f), now: f.now + seconds };
  edit(next);
  return next;
};
/** The finder says that it points so many degrees north of where it did. */
const points =
  (north: number, up = north) =>
  (f: Facts) => {
    const p = f.session!.pointing!;
    f.session!.pointing = { ...p, dec_deg: p.dec_deg + north, alt_deg: p.alt_deg! + up };
  };

const says = (v: View) => [v.title, v.line ?? null, v.main?.label ?? null, v.more.map((a) => a.label)];
const said = (v: Viewed, dragged: Dragged | null = null, busy: string | null = null) => says(aimView(v, dragged, busy));

describe("the photo on show", () => {
  it("is the newest whole one of the sky, whoever has taken it", () => {
    const f = facts();
    const one = watched(withPhoto(f, photo(f, 5), match(5)));
    expect(photoOn(one, null)).toMatchObject({ id: 5, w: 1236, exposure: 5, match: { ...M42, cd_deg: CD } });
    const two = photos(one.photos, withPhoto(later(f, 5), photo(f, 6, { purpose: "sub" })));
    expect(two.on).toMatchObject({ id: 6, match: null });
    // A star being focused, a dark, and one that is still on its way are no picture of what the camera sees.
    for (const edit of [
      { purpose: "focus" },
      { purpose: "dark" },
      { state: "exposing" as const },
      { state: "failed" as const },
    ])
      expect(photos(two, withPhoto(later(f, 9), photo(f, 7, edit))).on?.id).toBe(6);
    // The console has the pictures of its last eight.
    expect(photos(two, withPhoto(later(f, 99), photo(f, 13, { purpose: "focus" }))).on?.id).toBe(6);
    expect(photos(two, withPhoto(later(f, 99), photo(f, 14, { purpose: "focus" }))).on).toBeNull();
  });

  it("keeps where it points once the console matches another one", () => {
    const f = facts();
    const one = watched(withPhoto(f, photo(f, 5), match(5)));
    const next = photos(one.photos, withPhoto(later(f, 3), photo(f, 6, { state: "exposing" }), match(4, 40)));
    expect(next.on).toMatchObject({ id: 5, match: M42 });
    expect(photos(next, withPhoto(later(f, 9), photo(f, 6), no(6, "not_solved"))).on?.match).toBe("none");
    expect(photos(next, withPhoto(later(f, 9), photo(f, 6), no(6, "no_database"))).on?.match).toBe("untold");
  });

  it("is gone once the telescope has moved, and the next one is there again", () => {
    const f = facts();
    const one = watched(withPhoto(f, photo(f, 5), match(5)));
    const on = later(one, 5, onTheWay);
    const moved = { ...on, photos: photos(one.photos, on), aiming: null, trip: null };
    expect(photoOn(moved, null)).toBeNull();
    const there = withPhoto(later(f, 9), photo(f, 6, { requested_at: f.now + 7 }));
    expect(photoOn({ ...there, photos: photos(moved.photos, there), aiming: null, trip: null }, null)?.id).toBe(6);
    // Begun while it was still moving, it is a photo of streaks.
    const early = withPhoto(later(f, 9), photo(f, 6, { requested_at: f.now + 4 }));
    expect(photoOn({ ...early, photos: photos(moved.photos, early), aiming: null, trip: null }, null)).toBeNull();
  });

  it("notices a push, but neither the sky turning nor a telescope that stands still", () => {
    const one = ready();
    const after = (edit: (f: Facts) => void) => {
      const f = later(one, 1800, edit);
      return photoOn({ ...f, photos: photos(one.photos, f), aiming: null, trip: null }, null)?.id;
    };
    // Following, it keeps its stars. Standing still, it keeps its height, and the stars go by.
    expect(after(points(0, 6))).toBe(5);
    expect(after(points(6, 0))).toBe(5);
    expect(after(points(0.1))).toBe(5);
    expect(after(points(0.3))).toBeUndefined();
  });

  it("can't have been of here for whoever opens the page later, unless its match says so or it is new", () => {
    const f = facts((x) => (x.session!.motion!.since = x.now - 4000));
    const opened = (age: number, solve?: ImagingSolve, edit: (f: Facts) => void = () => {}) =>
      photos(UNSEEN, later(withPhoto(f, photo(f, 5, { requested_at: f.now - age }), solve), 0, edit)).on?.id;
    expect(opened(3000, match(5, 60))).toBe(5);
    expect(opened(3000, match(5, 200))).toBeUndefined();
    expect(opened(30)).toBe(5);
    expect(opened(3000)).toBeUndefined();
    expect(opened(30, match(5, 200))).toBeUndefined();
    // Sent somewhere since then, or pushed, it may be a few minutes of arc from what that photo shows.
    const sent = (ago: number) => (x: Facts) => (x.session!.motion!.since = x.now - ago);
    const push = (ago: number) => (x: Facts) =>
      (x.session!.track!.push = { state: "following", ...M42, at: x.now - ago });
    expect([opened(30, match(5), sent(40)), opened(30, match(5), sent(20))]).toEqual([5, undefined]);
    expect([opened(30, match(5), push(40)), opened(30, match(5), push(20))]).toEqual([5, undefined]);
    // Stopped, it holds nothing. The stars drift on, and the console no longer says when it was sent there.
    const stopped = (x: Facts) =>
      Object.assign(x.session!, { motion: undefined, track: { wanted: false, state: "off" } });
    expect(opened(30, match(5), stopped)).toBeUndefined();
  });

  it("stays under a finger until the telescope is there and has another one", () => {
    const one = ready();
    const dragged: Dragged = { photo: one.photos.on!, by: [100, 0] };
    const f = withPhoto(later(one, 8), photo(one, 6, { requested_at: one.now + 6 }), match(6));
    const next = { ...f, photos: photos(one.photos, f), aiming: null, trip: null };
    expect(photoOn(next, dragged)?.id).toBe(5);
    expect(photoOn(next, null)?.id).toBe(6);
    // Sent there, it keeps the picture on the way, and takes the new one when that is in.
    const on = later(one, 2, onTheWay);
    const way = { ...on, photos: photos(one.photos, on), aiming: null, trip: null };
    expect(photoOn(way, { ...dragged, sent: "M42" })?.id).toBe(5);
    expect(photoOn(next, { ...dragged, sent: "M42" })?.id).toBe(6);
    // Sent to something else since then, it has nothing to do with this picture any more.
    expect(photoOn(way, { ...dragged, sent: "M81" })).toBeNull();
    // Moved by somebody else, there is nothing left to frame.
    expect(photoOn(way, dragged)).toBeNull();
  });

  it("stays while the telescope is moved by what it shows", () => {
    const one = ready(undefined, 60);
    const on = later(one, 2, onTheWay);
    const way = { ...on, photos: photos(one.photos, on), trip: null };
    expect(photoOn({ ...way, aiming: { step: "centre", bring: true, due: null, first: 5, far: null } }, null)?.id).toBe(
      5,
    );
    expect(
      photoOn({ ...way, aiming: { step: "stand", bring: true, due: null, first: null, far: null } }, null),
    ).toBeNull();
  });
});

describe("the line over the picture", () => {
  const age = (seconds: number) => {
    const f = facts();
    const v = watched(withPhoto(f, photo(f, 5, { requested_at: f.now - 5 - seconds })));
    return captionOf(v, v.photos.on);
  };
  it("says how old the picture is", () => {
    expect([age(2), age(59), age(240)]).toEqual(["Camera, just now", "Camera, just now", "Camera, 4 min ago"]);
  });

  it("counts down to the next one, by the hour where that is long", () => {
    const coming = (exposure: number, since: number) => {
      const f = facts();
      const frame = photo(f, 6, { state: "exposing", exposure_ms: exposure * 1000, requested_at: f.now - since });
      const v = watched(withPhoto(f, frame));
      return captionOf(v, null);
    };
    // It takes two or three seconds to be here once its light is in.
    expect(coming(5, 4.5)).toBe("Camera. Next picture in 3 s");
    expect(coming(5, 7.4)).toBe("Camera. Next picture in a moment");
    expect(coming(300, 0)).toBe(`Camera. Next picture at ${clock(facts().now + 302.5)}`);
    const v = {
      ...ready(),
      aiming: { step: "stand" as const, bring: true, due: ready().now + 12, first: 5, far: null },
    };
    expect(captionOf(v, v.photos.on)).toBe("Camera. Next picture in 12 s");
    expect(captionOf({ ...v, aiming: null }, null)).toBeNull();
    // From a camera that has gone silent there may never be one.
    expect(coming(5, 60)).toBeNull();
  });

  it("knows a photo in flight from the ones that something else takes", () => {
    const f = facts();
    const on = (purpose: string, state: ImagingFrame["state"] = "exposing") =>
      inFlight(withPhoto(f, photo(f, 6, { purpose, state })).imaging)?.id;
    expect([on("frame"), on("preview"), on("frame", "receiving")]).toEqual([6, 6, 6]);
    expect([on("sub"), on("run"), on("focus"), on("dark"), on("frame", "saved")]).toEqual(Array(5).fill(undefined));
    expect(due(watched(withPhoto(f, photo(f, 6, { purpose: "preview", state: "exposing" }))))).toBeNull();
  });
});

describe("what the viewfinder says", () => {
  const SHOOT = "Photograph M42";
  const NEW = ["New photo"];
  const track = (edit: object) => (f: Facts) => void Object.assign(f.session!.track!, edit);
  const focusStep = (edit: object) => (f: Facts) =>
    void Object.assign(
      f.setup!.steps.find((x) => x.id === "imaging_focus")!,
      edit,
    );
  const place = (id: string, more: Partial<Target> = {}) => ({
    ...facts().session!.target!,
    id,
    messier: null,
    ...more,
  });
  const on = (target: Target) => (f: Facts) => {
    f.session!.target = target;
    f.session!.track!.target = target;
  };
  const framedAs = on(place("M42 6.2' W 2.1' N", { ra_deg: 83.71488, dec_deg: -5.35465 }));
  const here = (f: Facts) => {
    f.session!.target = null;
    f.session!.track!.target = place("here");
    f.session!.track!.here = {
      ...M42,
      ra_text: "",
      dec_text: "",
      constellation: { abbr: "Ori", name: "Orion" },
    };
  };

  it("asks for patience until a photo is in and matched, and for one where none is coming", () => {
    const f = facts();
    expect(said(watched(withPhoto(f, null)))).toEqual(["On M42", "Take a new photo to frame it.", SHOOT, NEW]);
    const SOON = ["On M42", "In a moment you can drag the picture.", SHOOT, []];
    expect(said(watched(withPhoto(f, photo(f, 5, { state: "exposing" }))))).toEqual(SOON);
    expect(said(watched(withPhoto(f, photo(f, 5))))).toEqual(SOON);
    expect(said(watched(withPhoto(f, photo(f, 5), match(5, 0, { state: "solving" }))))).toEqual(SOON);
    // The console matches only its last photo. After one that was broken off, the one before that never gets a match.
    const off = withPhoto(later(f, 5), photo(f, 6, { state: "aborted", preview: undefined }));
    const before = watched(withPhoto(f, photo(f, 5))).photos;
    expect(said(watched(off, before))).toEqual(["On M42", "Take a new photo to frame it.", SHOOT, NEW]);
    const v = {
      ...watched(withPhoto(f, null)),
      aiming: { step: "stand" as const, bring: true, due: null, first: null, far: null },
    };
    expect(said(v)).toEqual(SOON);
    // What was wrong with the last one is no news once there is another on its way.
    const few = watched(withPhoto(f, photo(f, 5), no(5, "too_few_stars")));
    expect(said(few)[0]).toBe("Too few stars in this photo");
    expect(said({ ...few, aiming: v.aiming })).toEqual(SOON);
    // Taking hold of what it has just come to is part of that.
    expect(said(watched(facts(track({ state: "armed" }))))[0]).toBe("On M42");
  });

  it("on its target: drag the picture, or photograph it", () => {
    expect(said(ready())).toEqual(["On M42", "Drag the picture to frame it.", SHOOT, NEW]);
    expect(drags(ready(), ready().photos.on, null)).toBe(true);
    // A photograph that waits for the camera is one of what was in the picture when it was asked for.
    expect(drags(ready(), ready().photos.on, "camera.free")).toBe(false);
    const f = facts();
    const untold = watched(withPhoto(f, photo(f, 5), no(5, "no_database")));
    expect(said(untold)).toEqual(["On M42", "This photo couldn't be matched, so it can't be dragged.", SHOOT, NEW]);
    expect(drags(untold, untold.photos.on, null)).toBe(false);
  });

  it("beside the middle it brings it in only where this page has sent it there", () => {
    // A first night's camera, as the simulator has it: M42 is more than a degree off, and not in the picture at all.
    const first = watched(recorded("runCentring", track({ wanted: true, state: "tracking" })));
    expect(Math.round(off(first, first.photos.on)! / 6) / 10).toBe(63.1);
    expect(said(first)).toEqual(["On M42", "1.1° off the middle. A photograph centres it.", SHOOT, NEW]);
    const aiming = { step: "stand" as const, bring: true, due: null, first: 14, far: null };
    expect(said({ ...first, aiming })[0]).toBe("Centring M42");
    // Two arcminutes are as good as none: a photograph begins closer than that by itself.
    expect([beside(ready(undefined, 1.9), ready(undefined, 1.9).photos.on), said(ready(undefined, 1.9))[1]]).toEqual([
      null,
      "Drag the picture to frame it.",
    ]);
    // While it lets go for a moment to be told where the camera looks, it is still at that.
    const between = watched(recorded("runCentring"));
    const CENTRING = ["Centring M42", "1.1° off.", SHOOT, []];
    expect(said({ ...between, aiming: { ...aiming, step: "centre" } })).toEqual(CENTRING);
    // The next photo is in, and what the last one has said is the newest there is until that is matched.
    const next = watched(withPhoto(facts(), photo(facts(), 15)));
    expect(said({ ...next, aiming: { ...aiming, step: "match", far: 3786 } })).toEqual(CENTRING);
  });

  it("a few minutes begin as it stands, so nothing is said that they would put right", () => {
    const brief = (v: Viewed) => aimView(v, null, null, { brief: true }).line;
    expect(brief(ready(undefined, 12))).toBe("12′ off the middle. You can drag it there.");
    expect(brief(ready(framedAs, 0))).toBe("7′ off. You can drag it back.");
    expect(brief(ready())).toBe("Drag the picture to frame it.");
  });

  it("says why where there is no time left for a photograph, and offers none", () => {
    const late = (late: "low" | "light") => says(aimView(ready(), null, null, { late }));
    expect(late("low")).toEqual([
      "On M42",
      "In a few minutes it's too low to photograph.",
      "Another target",
      ["New photo"],
    ]);
    expect(late("light")[1]).toBe("It's too light to photograph it now.");
    // Whatever is going on is told first.
    expect(says(aimView(ready(), null, "frame.move", { late: "low" }))[0]).toBe("Moving it there");
  });

  it("asks for no finger on a photo that is not on the screen yet", () => {
    const loading = (v: Viewed) => says(aimView(v, null, null, { loading: true })).slice(1);
    expect(loading(ready())).toEqual(["In a moment you can drag the picture.", "Photograph M42", ["New photo"]]);
  });

  it("only what can be done makes way for what comes after the photograph, not how it stands", () => {
    const hint = (v: Viewed) => aimView(v, null, null).hint === true;
    expect([hint(ready()), hint(watched(withPhoto(facts(), null)))]).toEqual([true, true]);
    expect([hint(ready(undefined, 12)), hint(ready(framedAs, 0))]).toEqual([false, false]);
  });

  it("dragged, on its way there, and there", () => {
    const v = ready();
    const dragged: Dragged = { photo: v.photos.on!, by: [100, 40] };
    expect(said(v, dragged)).toEqual(["Like this?", null, "Move it there", ["Put it back"]]);
    expect(said(v, { ...dragged, sent: "M42 6.2' W 2.1' N" }, "frame.move")).toEqual([
      "Moving it there",
      null,
      null,
      [],
    ]);
    expect(drags(v, dragged.photo, "frame.move")).toBe(false);
    const there = ready(framedAs, 0);
    const FRAMED = ["M42, as you framed it", null, SHOOT, ["New photo", "Middle again"]];
    expect(said({ ...there, photos: { ...there.photos, on: null } })).toEqual(FRAMED);
    // The picture that was dragged there is the old one, and says nothing of where the telescope is now.
    expect(said(there, { photo: there.photos.on!, by: [100, 40], sent: "M42 6.2' W 2.1' N" })).toEqual(FRAMED);
    expect(said(there)).toEqual([FRAMED[0], "7′ off. A photograph puts that right.", SHOOT, FRAMED[3]]);
    const aiming = { step: "photo" as const, bring: true, due: null, first: 5, far: null };
    expect(said({ ...there, aiming })).toEqual(["Moving it there", "7′ off.", SHOOT, []]);
    expect(said(v, null, "frame.middle")).toEqual(["Centring M42", null, null, []]);
  });

  it("on one panel of a mosaic: nobody has framed that", () => {
    const v = ready((f) => {
      framedAs(f);
      f.plan = {
        state: "ended",
        items: [{ name: "M42 6.2' W 2.1' N", panel: { mosaic: 0, number: 2 }, stacked_s: 0, stacked_subs: 0 }],
        mosaics: [{ name: "M42", panels: [1, 2], request: { target: "M42", mosaic: { columns: 2, rows: 1 } } }],
      } as unknown as Facts["plan"];
    });
    expect(said(v)[0]).toBe("On M42, panel 1 of 1");
    expect(said(v)[3]).toEqual(NEW);
  });

  it("with too few stars in the photo it takes longer ones, unless the focus or the finder is to blame", () => {
    const none = (exposure = 5, edit: (f: Facts) => void = () => {}) => {
      const f = facts((g) => {
        g.imaging!.settings!.exposure_ms = exposure * 1000;
        edit(g);
      });
      return said(watched(withPhoto(f, photo(f, 5, { exposure_ms: exposure * 1000 }), no(5, "too_few_stars"))));
    };
    const ANYWAY = ["Photograph anyway"];
    expect(none()).toEqual([
      "Too few stars in this photo",
      "Longer ones show more of them.",
      "Take 10 s photos",
      ANYWAY,
    ]);
    expect(none(10)).toEqual([
      "Sharp photos that match nothing",
      "Was the finder off, or knocked?",
      "New photo",
      [...ANYWAY, "Line up the finder"],
    ]);
    expect(none(5, focusStep({ state: "not_done" }))).toEqual([
      "Too few stars in this photo",
      "The camera hasn't been focused tonight.",
      "Focus",
      ANYWAY,
    ]);
    expect(
      none(5, (f) => {
        f.session!.field = { ...f.session!.field!, unsolved_s: 60 };
      }),
    ).toEqual(["No stars in this photo", "Cloud, or dew on the glass?", "New photo", ANYWAY]);
  });

  it("holding a bare spot, standing still, and let go of", () => {
    const spot = ready(here);
    expect(said(spot)).toEqual(["On this spot", "In Orion, 43° up in the south.", "Photograph this spot", NEW]);
    expect(aimView(spot, null, null).main?.deed).toBe("frame.spot");
    // It is wherever the camera looks, and not beside that.
    expect(off(spot, spot.photos.on)).toBeNull();
    expect(drags(spot, spot.photos.on, null)).toBe(true);
    // Sent to a place that was written out it stands on a target, and that has no name either.
    const out = ready(on(place("05h35m16.5s -05d23m23s")));
    expect(said(out)).toEqual(["On this spot", "43° up in the south.", "Photograph this spot", NEW]);
    expect(aimView(out, null, null).main?.deed).toBe("run.start");
    const ended = { wanted: false, state: "off" };
    const still = ready((f) => {
      track({ ...ended, target: null })(f);
      f.session!.goto = undefined;
    });
    expect(said(still)).toEqual(["Standing still", "The stars drift through the picture.", "Hold this spot", NEW]);
    expect(drags(still, still.photos.on, null)).toBe(false);
    // Whoever has stopped it on a bare spot has not lost any target, though one was chosen before.
    expect(said(ready(track({ ...ended, ended_reason: "stopped", target: place("here") })))[0]).toBe("Standing still");
  });

  it("stopped on its way to a target it only stands still, once somebody wants to see what is there", () => {
    const short = (state: "halted" | "failed", edit: object) =>
      ready((f) => {
        f.session!.goto = { ...f.session!.goto!, state };
        f.session!.mount!.moving = false;
        track(edit)(f);
      });
    const halted = short("halted", { wanted: false, state: "off", ended_reason: "stopped" });
    // A mount that was told to follow what it never got to is still at that, and holds nothing.
    const failed = short("failed", { state: "armed" });
    for (const v of [halted, failed]) {
      expect(said(v)[0]).toMatch(/^(Stopped|Didn't reach)/);
      const left = { ...v, trip: { ...v.trip!, left: true } };
      expect(said(left)).toEqual(["Standing still", "The stars drift through the picture.", "Hold this spot", NEW]);
    }
    const rolling = { ...halted.session!, mount: { ...halted.session!.mount!, moving: true } };
    expect(said({ ...halted, session: rolling, trip: { ...halted.trip!, left: true } })[0]).toBe("Stopping");
  });

  it("no longer following its target it says why, and goes there again where that is any use", () => {
    const ended = (reason: string, edit: (f: Facts) => void = () => {}) =>
      said(
        ready((f) => {
          track({ wanted: false, state: "off", ended_reason: reason })(f);
          edit(f);
        }),
      );
    expect(ended("stopped")).toEqual([
      "Not following M42",
      "Following is off. It will drift out of view in a minute or two.",
      "Go to M42",
      [],
    ]);
    expect(ended("stopped", points(2))[1]).toBe("Following is off, and it has drifted out of view.");
    // Stopped on its way to where somebody has framed it, it is M42 that it no longer follows.
    const moved = place("M42 6.2' W 2.1' N");
    expect(ended("stopped", track({ target: moved }))[0]).toBe("Not following M42");
    expect(ended("too_low").slice(1)).toEqual(["It has sunk too low to follow.", "Choose a target", []]);
    expect(ended("sun_up").slice(1)).toEqual(["The Sun is up.", "Choose a target", []]);
  });

  it("pushed by hand, and let go of again", () => {
    const push = (edit: object) => ready(track({ push: edit }));
    expect(said(push({ state: "moving" }))).toEqual(["Moved by hand", "It will hold wherever you let go.", null, []]);
    expect(drags(push({ state: "moving" }), ready().photos.on, null)).toBe(false);
    // Also in the middle of being centred, which comes to nothing with that.
    const centring = {
      ...push({ state: "moving" }),
      aiming: { step: "stand" as const, bring: true, due: null, first: 5, far: 66 },
    };
    expect(said(centring)[0]).toBe("Moved by hand");
    const left = { state: "following", ra_deg: 80, dec_deg: 3, at: 1 };
    expect(said(push(left))).toEqual([
      "Holding where you left it",
      "You moved it off M42.",
      "Back to M42",
      ["New photo", "Photograph this spot"],
    ]);
    const bare = ready((f) => {
      here(f);
      track({ push: left })(f);
    });
    expect(said(bare)).toEqual(["Holding where you left it", null, "Photograph this spot", NEW]);
  });

  it("pushed off it while the console measures the mount's slack, and minds no push", () => {
    const strays = (f: Facts) => {
      track({ readout: { distance_arcsec: 4000 } })(f);
      f.session!.pointing!.dec_deg += 1.1;
    };
    expect(said(ready(strays))).toEqual(["Moved off M42", "It's 1.1° away.", "Back to M42", NEW]);
    // To a bare spot there is no way back.
    const spot = ready((f) => {
      here(f);
      strays(f);
    });
    expect(said(spot)[0]).toBe("On this spot");
  });

  it("photographs a bare spot where the camera sees it, and where the finder has it before there is a photo", () => {
    const north = (v: Viewed) => Math.round((spotOf(v)!.dec_deg - M42.dec_deg) * 60);
    const since = (seconds: number, f: Facts) => {
      here(f);
      f.session!.motion = { by: "page", tool: "track", since: f.now - seconds };
      f.session!.pointing!.dec_deg = M42.dec_deg + 0.1;
    };
    expect(north(ready((f) => since(60, f), 3))).toBe(3);
    // Taken before it followed the sky, the photo shows what has drifted out of it since.
    expect(north(ready((f) => since(5, f), 3))).toBe(0);
    const left = ready((f) => {
      since(5, f);
      f.session!.track!.push = { state: "following", ra_deg: M42.ra_deg, dec_deg: M42.dec_deg + 0.2, at: 1 };
    });
    expect(north(left)).toBe(12);
  });

  it("passing overhead, taking hold again, and with no motors at all", () => {
    expect(said(ready(track({ state: "keyhole_wait" })))).toEqual([
      "M42 is passing overhead",
      "This mount can't follow straight up. It picks up again by itself.",
      null,
      [],
    ]);
    const again = ["Finding M42 again", "Hands off the tube for a moment.", null, []];
    expect(said(ready(track({ state: "restarting" })))).toEqual(again);
    expect(
      said(
        ready((f) => {
          track({ state: "armed" })(f);
          f.session!.goto = undefined;
        }),
      ),
    ).toEqual(again);
    const push = ready((f) => {
      track({ wanted: false, state: "off" })(f);
      const s = f.setup!.steps.find((x) => x.id === "first_solve")!;
      Object.assign(s, { note: "Push-to only" });
    });
    expect(said(push)).toEqual([
      "Pointed by hand",
      "43° up. The stars drift through.",
      "New photo",
      ["Another target"],
    ]);
  });

  it("a camera that says nothing, and one that something else has", () => {
    const f = facts();
    const waiting = (since: number) =>
      said(watched(withPhoto(f, photo(f, 6, { state: "exposing", requested_at: f.now - since }))));
    // Five seconds of light, two or three to be here, and twenty more.
    expect(waiting(27)[0]).toBe("On M42");
    const SILENT = ["The camera is silent", "Check its USB cable and its 12 V.", "Try again", []];
    expect(waiting(28)).toEqual(SILENT);
    expect(said(watched(withPhoto(f, photo(f, 6, { state: "failed" }))))).toEqual(SILENT);
    expect(said(watched(withPhoto(f, photo(f, 6, { state: "failed", requested_at: f.now - 3000 }))))[0]).toBe("On M42");
    const gone = facts((g) => (g.imaging!.state = "no_camera"));
    expect(said(watched(gone))).toEqual(SILENT);
    const silent = (address: string) =>
      facts((g) => {
        g.imaging!.state = "no_link";
        Object.assign(g.session!.node!, { connected: false, address });
        const rows = g.status!.groups.flatMap((group) => group.rows);
        Object.assign(
          rows.find((r) => r.key === "scope_node")!,
          { state: "down", words: "Not connected" },
        );
      });
    expect(said(watched(silent("192.168.1.20:50051")))).toEqual([
      "Can't reach the telescope's computer",
      "Is it switched on? It keeps trying.",
      "Try again",
      [],
    ]);
    // It is on where this page comes from it, and waits for the finder camera.
    expect(said(watched(silent("127.0.0.1:50051")))).toEqual([
      "Can't find the finder camera",
      "Check its cable. If it stays away, start the telescope's computer again.",
      "Try again",
      [],
    ]);
    // Until it has had its time to start, no part of the telescope is to blame.
    const starting = silent("127.0.0.1:50051");
    starting.missed = { scope_node: starting.now - 3 };
    expect(said(watched(starting)).slice(0, 2)).toEqual(["The telescope doesn't answer", "Give it a few seconds."]);
    // Before anybody has said where the telescope's computer is there is no cable to look after.
    const nowhere = facts((g) => {
      g.imaging!.state = "no_camera";
      Object.assign(g.session!.node!, { connected: false, address: null });
    });
    expect(said(watched(nowhere))).toEqual([
      "No telescope yet",
      "First the page needs its computer's address.",
      "Connect it",
      [],
    ]);

    const set = { id: "dark-20261224T010037Z", kind: "dark", state: "frames", wanted: 20, taken: 4, exposure_ms: 5000 };
    const has = (edit: (f: Facts) => void) => said(ready(edit)).slice(0, 2);
    const darks = has((g) => {
      g.imaging!.calibration = { set } as unknown as NonNullable<Facts["imaging"]>["calibration"];
    });
    expect(darks[0]).toBe("The camera is busy");
    expect(darks[1]).toMatch(/^Darks, \d+ (s|min) left\.$/);
    expect(
      has((g) => {
        g.imaging!.focus = { aid: { state: "running", check: false } } as NonNullable<Facts["imaging"]>["focus"];
      }),
    ).toEqual(["The camera is busy", "It is being focused."]);
    // Nobody else may be there to end that, so it can be done from here.
    const lining = said(
      ready((g) => void (g.imaging!.align = { state: "running", since: 0, exposure_ms: 1000, frames: 0 })),
    );
    expect(lining).toEqual(["The camera is busy", "The finder is being lined up.", null, ["Stop that"]]);
  });
});

describe("a longer photo", () => {
  it("is at least twice as long, and one that the camera takes", () => {
    const next = (exposure: number, set = exposure, max = 3_600_000) => {
      const f = facts((g) => {
        g.imaging!.settings!.exposure_ms = set * 1000;
        g.imaging!.camera!.exposure_ms = { min: 1, max };
      });
      return longer(f, { exposure });
    };
    expect([0.5, 1, 3, 5, 12.5, 30].map((s) => next(s))).toEqual([1, 2, 8, 10, 25, 60]);
    expect(next(45)).toBeNull();
    expect(next(5, 5, 8000)).toBeNull();
    // Set longer since that photo, it goes on from there.
    expect(next(1, 5)).toBe(10);
  });
});

describe("a move", () => {
  const going = (alt: number, edit: (f: Facts) => void = () => {}) =>
    recorded("going", (f) => {
      f.session!.mount!.counted = { ...f.session!.mount!.counted!, alt_deg: 38 - alt, az_deg: 134 };
      f.session!.goto = {
        ...f.session!.goto!,
        state: "slewing",
        destination: { alt_deg: 38, az_deg: 134, to_go_deg: alt },
      };
      edit(f);
    });

  it("of less than two degrees stays with the picture, however near its end a longer one is", () => {
    expect(nearby(trip(null, going(1.9)))).toBe(true);
    expect(nearby(trip(null, going(2.1)))).toBe(false);
    const long = trip(null, going(40));
    expect(nearby(long)).toBe(false);
    expect(nearby(trip(long, going(0.5)))).toBe(false);
    // It is over, and what went wrong with it is still about a long one.
    const there = trip(
      long,
      recorded("going", (f) => (f.session!.goto!.state = "failed")),
    );
    expect(nearby(there)).toBe(false);
    expect(nearby(trip(there, going(0.5)))).toBe(true);
  });

  it("that came to nothing is news until somebody has gone on from it, and the next one is again", () => {
    const failed = recorded("going", (f) => {
      f.session!.goto!.state = "failed";
      f.session!.mount!.moving = false;
    });
    const over = trip(trip(null, going(40)), failed);
    expect(cutShort(failed, over)).toBe(true);
    // Also for a page that is opened only now.
    expect(trip(null, failed)).toMatchObject({ over: true });
    const left = { ...over!, left: true };
    expect([cutShort(failed, left), cutShort(failed, trip(left, failed))]).toEqual([false, false]);
    expect(cutShort(failed, trip(trip(left, going(40)), failed))).toBe(true);
  });

  it("is measured over the sky, where near the top half a turn is no distance", () => {
    const up = going(0, (f) => {
      f.session!.mount!.counted = { ...f.session!.mount!.counted!, alt_deg: 89.5, az_deg: 10 };
      f.session!.goto!.destination = { alt_deg: 89.5, az_deg: 190, to_go_deg: 180 };
    });
    expect(trip(null, up)!.far).toBeCloseTo(1, 1);
  });

  it("without a word on where it ends goes by its target, and across the sky it is long", () => {
    const at = (edit: (f: Facts) => void) =>
      trip(
        null,
        going(40, (f) => {
          delete f.session!.goto!.destination;
          edit(f);
        }),
      );
    const near = at((f) => {
      f.session!.pointing = { ...f.session!.pointing!, ra_deg: M42.ra_deg, dec_deg: M42.dec_deg + 1 };
    });
    expect(near!.far).toBeCloseTo(1, 3);
    expect(nearby(at((f) => delete f.session!.goto!.target_id))).toBe(false);
  });
});
