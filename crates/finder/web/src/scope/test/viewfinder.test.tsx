// The viewfinder, against a console whose telescope and camera do what they are told: somebody frames a target with a
// finger, and what the console hears of it has to be right, and in the right order.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { button, fresh, headline, later, night, press, staying, stop, tap, type Body, type Recorded } from "./page";
import {
  DOWN,
  drag,
  finger,
  framing,
  goThere,
  line,
  look,
  M42,
  main,
  PHOTO,
  pictures,
  refused,
  said,
  shoot,
  shown,
  small,
  T,
} from "./telescope";

fresh();
pictures();

/** The camera's picture fills the window, or what stands in for it there. */
const through = () => document.querySelector(".through");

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
    // The phone may take the finger for something of its own.
    await drag(50, false);
    await act(async () => void fireEvent.pointerCancel(through()!, { pointerId: 1 }));
    expect(headline()).toBe("On M42");

    // It goes on from where it was left.
    await drag(20);
    await drag(30);
    told.length = 0;
    await tap("Move it there");
    expect([headline(), stop() != null, shown()]).toEqual(["Moving it there", true, before]);
    // It takes hold with a little swing, and the photo of what has come of it waits for the end of that: four seconds.
    // It takes one itself, and then it has to come in.
    const there = ["M42, as you framed it", "Camera. Next picture in 8 s"];
    await waitFor(() => expect([headline(), document.querySelector(".plate")?.textContent]).toEqual(there));
    expect(told).toEqual([`PUT /api/session {"target":"${DOWN}"}`, "POST /api/goto", 'POST /api/track {"on":true}']);
    expect(s.target?.id).toBe(DOWN);
    // One is on its way already.
    expect(button("New photo")).toHaveProperty("disabled", true);
    await waitFor(() => expect(shown()).not.toBe(before));
    await waitFor(() => expect(told.slice(3)).toEqual(PHOTO));
    expect(small()).toEqual(["New photo", "Middle again"]);
    // It is in the middle, and there is nothing more to do about that.
    await later(1500);
    expect(told.slice(3)).toEqual(PHOTO);

    // Whatever leads to M42 tonight goes there, and so does a photograph of it.
    await tap("Choose");
    await press(screen.getByRole("button", { name: /^Orion Nebula/ }));
    await tap("Choose M42");
    expect(screen.getByText("Camera frame, as you framed it")).toBeTruthy();
    told.length = 0;
    await tap("Go there first");
    await waitFor(() => expect(told[0]).toBe(`PUT /api/session {"target":"${DOWN}"}`));
    // What was dragged there has had its day.
    expect(shown()).toBeUndefined();
    await waitFor(() => expect(headline()).toBe("M42, as you framed it"));
    told.length = 0;
    await tap("Middle again");
    await waitFor(() => expect(headline()).toBe("On M42"));
    expect(told[0]).toBe('PUT /api/session {"target":"M42"}');
  });

  it("goes with a finger only as far as there is a picture", async () => {
    const { told } = await look();
    await shoot();
    await framing();
    await drag(500);
    told.length = 0;
    await tap("Move it there");
    await waitFor(() => expect(headline()).toBe("M42, as you framed it"));
    expect(told[0]).toBe(`PUT /api/session {"target":"M42 22.6' E"}`);
  });

  it("photographs what it shows, also where something else has been chosen since", async () => {
    const it = await look();
    it.s.target = { ...it.s.target!, id: "NGC 224", messier: "M31", common_names: [] };
    expect(headline()).toBe("On M42");
    await tap("Photograph M42");
    await waitFor(() => expect(it.told).toHaveLength(2));
    expect(it.told[0]).toBe('PUT /api/session {"target":"M42"}');
    expect(it.told[1]).toMatch(/imaging\/run/);
  });

  it("is where a move from here leads to, also before the camera has been focused", async () => {
    const blurred = (n: Recorded) => {
      n.imaging["focus"] = { unit: "px", record: {} };
      for (const it of (n.setup as { steps: Body[] }).steps) if (it["id"] === "imaging_focus") it["state"] = "not_done";
    };
    const { told } = await look({ edit: blurred });
    await goThere();
    await framing();
    expect([headline(), told.slice(-2)]).toEqual(["On M42", PHOTO]);
  });

  it("goes back to what the telescope was pushed away from by hand, and shows it", async () => {
    const it = await look();
    const elsewhere = { ra_deg: M42.ra_deg, dec_deg: M42.dec_deg + 3 };
    it.s.track!.push = { state: "following", ...elsewhere, at: it.s.time };
    // What it was on is not always what was chosen last.
    it.s.target = { ...it.s.target!, id: "NGC 224", messier: "M31", common_names: [] };
    await waitFor(() => expect([headline(), main()]).toEqual(["Holding where you left it", "Back to M42"]));
    await later(1200);
    await tap("Back to M42");
    await framing();
    expect(it.told).toEqual([
      'PUT /api/session {"target":"M42"}',
      "POST /api/goto",
      'POST /api/track {"on":true}',
      ...PHOTO,
    ]);
  });

  it("photographs for as long as is picked above the button, and says what comes then", async () => {
    const { told, v } = await look({ beside: 12 });
    const pick = (name: RegExp) =>
      press(within(screen.getByRole("group", { name: "How long" })).getByRole("button", { name }));
    await pick(/^Until/);
    await staying();
    expect(line()).toBe("Then it stays on M42.");
    await tap(/^stays on M42/);
    expect(line()).toBe("Then it puts itself away.");
    await shoot();
    await waitFor(() => expect(line()).toBe("12′ off the middle. A photograph centres it. Then it puts itself away."));
    // A few minutes begin at once where it stands, and centre nothing.
    await pick(/^5 min/);
    expect(line()).toBe("12′ off the middle. You can drag it there.");
    told.length = 0;
    v.settings.exposure_ms = 5000;
    await tap("Photograph M42");
    await waitFor(() => expect(told[0]).toMatch(/^POST \/api\/imaging\/stack \{"subs":\d+\}$/));
    // The telescope of these tests takes no such photographs, so it may be asked again. Nothing else is asked of it.
    expect(new Set(told).size).toBe(1);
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

  it("is moved with a finger too, and goes by its place in the sky from then on", async () => {
    const it = await look({ edit: drifting });
    await tap("Shoot");
    await tap("Hold this spot");
    await waitFor(() => expect(headline()).toBe("On this spot"));
    await waitFor(() => expect(through()?.getAttribute("data-free")).toBe("true"));
    it.told.length = 0;
    await drag(50);
    await tap("Move it there");
    await waitFor(() => expect(it.told[0]).toMatch(/^PUT \/api\/session \{"target":"05h35m3\d\.\ds -05d23m\d\ds"\}$/));
    await waitFor(() => expect(headline()).toBe("On this spot"));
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
    await waitFor(() => expect([headline(), through()]).toEqual(["Moving to M42", null]));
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
    it.photographs();
    await waitFor(() => expect([headline(), through()]).toEqual(["Moving to M42", null]));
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

  it("takes a photo there also where the last one was broken off, and the one before can't be matched any more", async () => {
    const sub = { exposure_ms: 1000, requested_at: T - 30, width: 1236, height: 822, purpose: "sub" };
    const it = await look({
      edit: (n) => {
        done(n);
        n.imaging["frame"] = { ...sub, id: 38, state: "saved", preview: "/api/imaging/frames/38/preview.jpg" };
      },
    });
    it.v.frame = { ...sub, id: 39, state: "aborted" };
    // The page hears of that as soon as somebody looks at it again.
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await later(100);
    await tap("Shoot again");
    await framing();
    expect(it.told).toEqual(PHOTO);
  });

  it("loaded anew by the phone takes no photo, and says above how one has ended that nobody has heard of", async () => {
    history.replaceState(null, "", "/#aim");
    // Nobody has touched the page yet.
    Object.defineProperty(navigator, "userActivation", { value: { isActive: false }, configurable: true });
    const it = await look({ edit: done });
    expect(headline()).toBe("On M42");
    await later(600);
    expect(it.told).toEqual([]);
    Reflect.deleteProperty(navigator, "userActivation");
    await tap("M42 is done");
    await waitFor(() => expect(headline()).toBe("M42 is done"));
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
