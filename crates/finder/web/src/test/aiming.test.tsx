// The camera has one owner on the page: no order for it goes out in the middle of a photo, whoever has taken that. And what
// the page does by itself, to bring a target into the middle, is over as soon as anything else is wanted.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { button, fresh, headline, later, night, part, press, stop, tap, type Body } from "./page";
import {
  drag,
  framing,
  goThere,
  line,
  look,
  PHOTO,
  pictures,
  refused,
  shoot,
  shown,
  small,
  type Rig,
} from "./telescope";

fresh();
pictures();

const LET_GO = 'POST /api/track {"on":false}';
const FOLLOW = 'POST /api/track {"on":true}';
const asked = (order: RegExp, told: string[]) => told.filter((t) => order.test(t));

describe("bringing a target into the middle", () => {
  const OFF = "1.1° off the middle. A photograph centres it.";
  /** Sent to M42 from here, with a camera that looks somewhere else than the console thinks, up to the first photo of it. */
  const centring = async (kept: "later match" | null = null) => {
    const it = await look({ beside: 66, edit: (n) => (n.session["target"] = null) });
    it.kept = kept;
    it.s.track = { wanted: false, state: "off" };
    await goThere();
    await waitFor(() => expect([headline(), line()]).toEqual(["Centring M42", "1.1° off."]));
    return it;
  };

  it("takes a second photo that the console can believe, and lets go for a moment to have it do so", async () => {
    const { told } = await centring();
    expect(small()).toEqual([]);
    await framing();
    expect(headline()).toBe("On M42");
    expect(told).toEqual([
      'PUT /api/session {"target":"M42"}',
      "POST /api/goto",
      FOLLOW,
      // The first one is too early for the console to believe where the camera looks, and is matched all the same.
      ...PHOTO,
      ...PHOTO,
      // Following it, the console would keep that to itself.
      LET_GO,
      FOLLOW,
      ...PHOTO,
    ]);
  });

  it("is waited for by a photograph of a few minutes, which would not do it by itself", async () => {
    const it = await centring();
    const pick = within(screen.getByRole("group", { name: "How long" }));
    await press(pick.getByRole("button", { name: /^5 min/ }));
    it.answer["POST /api/imaging/stack"] = () => it.v;
    await tap("Photograph M42");
    await waitFor(() => expect(screen.getByText("It begins as soon as that is in the middle.")).toBeTruthy());
    await waitFor(() => expect(asked(/imaging\/stack/, it.told)).toHaveLength(1), { timeout: 20_000 });
    // The telescope had been brought there by then.
    expect(it.told.filter((t) => t === LET_GO)).toHaveLength(1);
    expect(it.told.lastIndexOf(FOLLOW)).toBeLessThan(it.told.findIndex((t) => /imaging\/stack/.test(t)));
  });

  it("begins where somebody has pushed it meanwhile, once they let go", async () => {
    const it = await centring();
    const pick = within(screen.getByRole("group", { name: "How long" }));
    await press(pick.getByRole("button", { name: /^5 min/ }));
    it.answer["POST /api/imaging/stack"] = () => it.v;
    await tap("Photograph M42");
    await waitFor(() => expect(screen.getByText("It begins as soon as that is in the middle.")).toBeTruthy());
    const track = it.s.track!;
    it.s.track = { ...track, push: { state: "moving" } };
    await waitFor(() => expect(line()).toBe("It begins where you let go."), { timeout: 5000 });
    expect(headline()).toBe("Moved by hand");
    await later(1000);
    expect(asked(/imaging\/stack/, it.told)).toHaveLength(0);
    it.s.track = { ...track, push: { state: "following", ra_deg: 83.8, dec_deg: -5.4, at: it.s.time } };
    await waitFor(() => expect(asked(/imaging\/stack/, it.told)).toHaveLength(1), { timeout: 20_000 });
    expect(it.told).toContain('POST /api/track {"on":true,"here":true}');
  });

  it("takes hold again as soon as the console is back in reach", async () => {
    const it = await look({ beside: 66, edit: (n) => (n.session["target"] = null) });
    it.s.track = { wanted: false, state: "off" };
    const track = it.answer["POST /api/track"]!;
    let gone = 0;
    // It has let go, and for the next seconds no order gets there.
    it.answer["POST /api/track"] = () => {
      if (it.told.at(-1) === LET_GO) gone = 2;
      else if (gone-- > 0) throw new TypeError("Failed to fetch");
      return track();
    };
    await goThere();
    await waitFor(() => expect(asked(/"on":false/, it.told)).toHaveLength(1), { timeout: 8000 });
    await framing();
    const since = it.told.slice(it.told.indexOf(LET_GO));
    expect(since).toEqual([LET_GO, FOLLOW, FOLLOW, FOLLOW, ...PHOTO]);
  });

  it("is left to a photograph where nobody here has sent the telescope there", async () => {
    const { told } = await look({ beside: 66 });
    await shoot();
    await waitFor(() => expect(line()).toBe(OFF));
    await later(1500);
    expect(told).toEqual(PHOTO);
  });

  it("is left to it as well once one has been taken", async () => {
    const it = await centring();
    await tap("Photograph M42");
    await waitFor(() => expect(headline()).toBe("Moving to M42"));
    const run = night("runEnded").imaging["run"] as { ended: Body };
    await waitFor(() => expect(it.s.track?.state).toBe("tracking"));
    it.v.run = { ...run, started_at: it.s.time - 5, ended: { ...run.ended, reason: "duration_limit", at: it.s.time } };
    await waitFor(() => expect(headline()).toBe("M42 is done"));
    it.told.length = 0;
    await tap("Shoot again");
    await waitFor(() => expect(line()).toBe(OFF));
    await later(1500);
    expect(it.told).toEqual(PHOTO);
  });

  it("ends when somebody here goes on to something else", async () => {
    const it = await centring();
    await tap("Choose");
    it.told.length = 0;
    await later(1500);
    expect(it.told).toEqual([]);
  });

  it.each(["before its first photo", "between two photos"])("leaves it where a hand has pushed it %s", async (when) => {
    const it = await look({ beside: 66, edit: (n) => (n.session["target"] = null) });
    it.s.track = { wanted: false, state: "off" };
    // No later photo is matched before the page has heard of the push, however long that takes.
    it.kept = "later match";
    await goThere();
    const first = when.startsWith("before");
    // Nobody waits for that photo, so none is taken yet.
    if (first) await tap("Choose");
    else await waitFor(() => expect(headline()).toBe("Centring M42"));
    await waitFor(() => expect(it.s.track?.state).toBe("tracking"));
    // The next photo may have been asked for by the time that the first one is seen here.
    const from = first ? it.told.length : it.told.indexOf(PHOTO[1]!) + 1;
    const since = () => it.told.slice(from);
    it.s.track!.push = { state: "following", ra_deg: 81.5, dec_deg: -5.7, at: it.s.time };
    if (first) await tap("Shoot");
    await waitFor(() => expect(headline()).toBe("Holding where you left it"));
    it.kept = null;
    // One photo shows what it is on now, and that is all.
    await waitFor(() => expect(since()).toEqual(PHOTO), { timeout: 8000 });
    await later(1200);
    expect(headline()).toBe("Holding where you left it");
    expect(since()).toEqual(PHOTO);
  });

  it.each(["a photograph", "another move"])(
    "has %s wait until the telescope follows again that it has just let go of",
    async (what) => {
      const it = await centring();
      it.kept = "pointing";
      await waitFor(() => expect(it.told).toContain(LET_GO));
      await (what === "a photograph" ? tap("Photograph M42") : goThere());
      await later(500);
      expect(it.told.at(-1)).toBe(LET_GO);
      it.kept = null;
      const next = what === "a photograph" ? /imaging\/run/ : /goto/;
      const since = () => it.told.slice(it.told.indexOf(LET_GO) + 1);
      await waitFor(() => expect(asked(next, since())).toHaveLength(1));
      expect(since()[0]).toBe(FOLLOW);
      await waitFor(() => expect(it.s.track?.state).toBe("tracking"));
    },
  );

  it.each(["a photograph is asked for here", "its photos are stacked for the chat"])(
    "lets go of nothing any more once %s",
    async (what) => {
      const it = await centring("later match");
      // Told since the first photo, however long it took to see that on the page.
      await waitFor(() => expect(it.told.slice(it.told.indexOf(PHOTO[1]!) + 1)).toEqual(PHOTO));
      // The next photo is on show, and it is not known yet where that one points.
      expect([headline(), line()]).toEqual(["Centring M42", "1.1° off."]);
      const here = what.endsWith("here");
      if (here) await tap("Photograph M42");
      else it.v.stack = night("runStacking").imaging["stack"];
      // The match is there before it is known that the photograph has begun.
      it.kept = here ? "run" : null;
      await later(800);
      expect(it.told).not.toContain(LET_GO);
      it.kept = null;
      await waitFor(() => expect(headline()).toBe(here ? "Moving to M42" : "Photographing here"));
      if (here) return;
      it.v.stack = null;
      await waitFor(() => expect([line(), small()]).toEqual([OFF, ["New photo"]]));
    },
  );
});

describe("the camera, while a photo is on its way", () => {
  /** Somebody in the chat has just begun one, and the page has not heard of it yet. */
  const taken = async (options?: Rig) => {
    const it = await look(options);
    it.begins();
    return it;
  };
  const waits = async (it: Awaited<ReturnType<typeof look>>, order: RegExp) => {
    await later(700);
    expect(asked(order, it.told)).toEqual([]);
    it.arrives();
    await waitFor(() => expect(asked(order, it.told)).not.toEqual([]));
    expect([it.v.frame?.state, refused()]).toEqual(["saved", undefined]);
  };
  /** Set how long each photo takes, on its sheet. */
  const lasts = async (seconds: string) => {
    await tap(/^Each photo/);
    await tap(/^Seconds for each photo/);
    const field = screen.getByRole("textbox", { name: "Seconds for each photo" });
    await act(async () => void fireEvent.change(field, { target: { value: seconds } }));
    await act(async () => void fireEvent.keyDown(field, { key: "Enter" }));
    await tap("Done");
  };

  it("is waited for by a photograph, whose button is busy meanwhile and no Stop", async () => {
    const it = await taken();
    await tap("Photograph M42");
    expect([stop(), button("Photograph M42").getAttribute("aria-busy")]).toEqual([null, "true"]);
    // Nobody wonders for long why nothing happens.
    await waitFor(() => expect(screen.getByText("Waiting for the last photo.")).toBeTruthy());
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
    await lasts("2");
    await waits(it, /imaging\/settings/);
    it.told.length = 0;
    await waitFor(() => expect(it.told).toEqual(PHOTO));
    expect(it.v.frame?.exposure_ms).toBe(2000);
  });

  it("takes no such photo where nobody is looking at one", async () => {
    const { told } = await look();
    await tap("Choose");
    await press(screen.getByRole("button", { name: /^Orion Nebula/ }));
    await tap("Choose M42");
    await lasts("2");
    await waitFor(() => expect(told).toHaveLength(1));
    await later(2300);
    expect(told).toEqual(['PUT /api/imaging/settings {"exposure_ms":2000}']);
  });

  it("is waited for again when somebody else was quicker", async () => {
    const { told, refuse } = await look();
    refuse.push(["/api/imaging/run", 409, "an exposure is in progress"]);
    await tap("Photograph M42");
    await waitFor(() => expect(asked(/imaging\/run/, told)).toHaveLength(2));
    expect(refused()).toBeUndefined();
  });

  it("is waited for by the photo that follows a move, also where nobody here has heard of the other one", async () => {
    // It lasts until long after the telescope has come to rest, and shows nothing but the move.
    const it = await taken();
    it.refuse.push(["/api/imaging/frame", 409, "an exposure is already in progress"]);
    await goThere();
    await waitFor(() => expect(it.s.track?.state).toBe("tracking"));
    await waits(it, /imaging\/frame/);
    await framing();
    expect(it.told.slice(3)).toEqual([PHOTO[0], ...PHOTO]);
  });

  it("is not asked for another one where somebody has just been quicker", async () => {
    const it = await look();
    await shoot();
    await framing();
    const take = it.answer[PHOTO[0]!]!;
    it.answer[PHOTO[0]!] = () => {
      it.answer[PHOTO[0]!] = take;
      it.begins(20);
      return take();
    };
    it.told.length = 0;
    await waitFor(() => expect(button("New photo")).toHaveProperty("disabled", false));
    await tap("New photo");
    await waitFor(() => expect(it.told.at(-1)).toBe(PHOTO[1]));
    expect(it.told).toEqual(PHOTO);
    await framing();
    expect(refused()).toBeUndefined();
  });

  it("is not waited for once it should have been here long ago", async () => {
    const it = await taken();
    Object.assign(it.v.frame!, { exposure_ms: 1000, requested_at: it.s.time - 60 });
    await tap("Photograph M42");
    // The console gives it up by itself after two and a half minutes.
    await waitFor(() => expect(refused()).toBe("The camera is silent. Check its cables, then try again in 2 min."));
    expect(it.told).toEqual([]);
  });

  it("is not blamed for a photo that never comes when all of the telescope has gone silent", async () => {
    const it = await taken();
    Object.assign(it.v.frame!, { exposure_ms: 1000, requested_at: it.s.time });
    await tap("Photograph M42");
    await waitFor(() => expect(line()).toBe("Waiting for the last photo."), { timeout: 4000 });
    it.s.node = { ...it.s.node!, address: "192.168.1.20:50051", connected: false };
    part(it.at.now, "scope_node", "down", "Not connected · check that scope-node is running");
    const { refresh } = await import("../console");
    await act(async () => refresh());
    const silent = "The telescope doesn't answer. Try again in a few seconds.";
    await waitFor(() => expect(refused()).toBe(silent), { timeout: 8000 });
    expect(it.told).toEqual([]);
  });

  it("is asked for a new one where the last was broken off and nobody had the one before it matched", async () => {
    const it = await look();
    it.begins(1);
    await waitFor(() => expect(shown()).toBeDefined());
    expect(line()).toBe("In a moment you can drag the picture.");
    // That is how a photograph leaves it that is ended in the middle of a photo.
    it.v.frame = { ...it.v.frame!, id: it.v.frame!.id + 1, state: "aborted", preview: undefined };
    await waitFor(() => expect(line()).toBe("Take a new photo to frame it."));
    it.told.length = 0;
    await shoot();
    await framing();
    expect(it.told).toEqual(PHOTO);
  });

  it("has a photo of somebody else's matched, and asks for that again if it came to nothing", async () => {
    const it = await look();
    it.refuse.push(["/api/imaging/solve", 503, "the computer is busy"]);
    it.begins(1);
    await waitFor(() => expect(shown()).toBeDefined());
    await waitFor(() => expect(it.told).toEqual([PHOTO[1]]));
    await framing();
    expect(it.told).toEqual([PHOTO[1], PHOTO[1]]);
  });

  it("is asked for nothing while it is not there", async () => {
    const it = await look();
    it.refuse.push(["/api/imaging/solve", 409, "the imaging camera is not connected"]);
    it.begins(1);
    await waitFor(() => expect(shown()).toBeDefined());
    it.v.state = "no_camera";
    await waitFor(() => expect(headline()).toBe("The camera is silent"));
    it.told.length = 0;
    await later(2300);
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
    await waitFor(() => expect(shown()).toBe(`/api/imaging/frames/${it.v.frame!.id}/preview.jpg`));
    await waitFor(() => expect(it.told).toHaveLength(3));
    await framing();
  });
});
