// Around a photograph: what goes before it, what leaving it costs, and what is left of it.
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { setUi } from "../ui";
import { button, fresh, headline, later, night, open, passes, press, tap, type Body, type Recorded } from "./page";

fresh();

const H = 3600;
/** 8:55 PM on a December evening in the middle of the United States, with M42 well up. */
const T = Date.UTC(2026, 11, 23, 1, 35) / 1000;
/** A recorded night moved to that evening and place, where the real sky has something to say. */
const moved = (n: Recorded) => {
  n.session.time = T;
  n.session["site"] = { lat_deg: 35, lon_deg: -75 };
};
const run = (n: Recorded) => n.imaging["run"] as Body;
const line = () => document.querySelector("header.say p")?.textContent;
const orders = (at: { told: string[] }, path: string) => at.told.filter((t) => t.includes(path));
const row = (name: RegExp) => screen.getByRole("button", { name });

describe("focusing", () => {
  const start = () => tap("Start focusing");

  it("holds the sky first, so that only the focuser changes the star", async () => {
    const at = await open(night("nextNight"));
    await start();
    expect(at.told).toEqual(['POST /api/track {"on":true,"here":true}', 'POST /api/imaging/focus {"star":true}']);
  });

  it("goes on without where the sky cannot be held", async () => {
    const at = await open(night("nextNight"));
    at.refuse.push(["/api/track", 409, "the night has no sync yet"]);
    await start();
    expect(at.told.at(-1)).toBe('POST /api/imaging/focus {"star":true}');
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("leaves a mount alone that is holding a target already", async () => {
    const at = await open(
      night("runEnded", (n) => {
        n.imaging["run"] = null;
        n.imaging["stack"] = null;
      }),
    );
    await tap("Focus");
    await tap("Start focusing");
    expect(orders(at, "/api/track")).toEqual([]);
    expect(at.told.at(-1)).toBe('POST /api/imaging/focus {"star":true}');
  });

  it("is where 'Refocus' leads when somebody has begun it already", async () => {
    // This phone lay on another page when a photograph stopped for its focus.
    history.replaceState(null, "", "/#shoot");
    const at = await open(night("runFocusPause"));
    await waitFor(() => expect(headline()).toBe("Focus not measured yet"));
    await tap("Refocus");
    // The console would turn a second one down.
    expect(orders(at, "/api/imaging/focus")).toEqual([]);
    await waitFor(() => expect(button("Photograph M42")).toBeTruthy());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("goes on to choosing afterwards: a bare patch of sky is no target", async () => {
    await open(
      night("focused", (n) => {
        n.session["target"] = { id: "NGC 1976", messier: "M42", common_names: [], ra_deg: 83.8, dec_deg: -5.4 };
        n.session["track"] = { wanted: true, state: "tracking", target: { id: "here", ra_deg: 40, dec_deg: 30 } };
      }),
    );
    expect(button(/^Choose /)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/\bhere\b/);
  });
});

describe("leaving a photograph", () => {
  it("to focus again says what that costs, saves it, and then focuses", async () => {
    const at = await open(night("runStacking"));
    await tap("Focus");
    await tap("Focus the camera");
    const asked = within(screen.getByRole("dialog"));
    expect(asked.getByRole("heading").textContent).toBe("End the photograph of M42?");
    expect(asked.getByText(/^Its 4 photos will be saved first/)).toBeTruthy();
    expect(at.told).toEqual([]);
    at.answer["DELETE /api/imaging/run"] = () => (at.now = night("runEnded")).imaging;
    await press(asked.getByRole("button", { name: "Focus again" }));
    await waitFor(() => expect(at.told.at(-1)).toBe('POST /api/imaging/focus {"star":true}'));
    expect(at.told[0]).toBe("DELETE /api/imaging/run");
  });

  it("for the eyepiece asks the same way", async () => {
    const at = await open(night("runStacking"));
    await tap("Start");
    await tap("Eyepiece");
    const asked = within(screen.getByRole("dialog"));
    expect(asked.getByText(/^Its 4 photos will be saved first/)).toBeTruthy();
    at.answer["DELETE /api/imaging/run"] = () => (at.now = night("runEnded")).imaging;
    await press(asked.getByRole("button", { name: "Switch to the eyepiece" }));
    await waitFor(() => expect(at.told).toHaveLength(2));
    expect(at.told).toEqual(["DELETE /api/imaging/run", 'PUT /api/setup/kind {"kind":"visual","stop":true}']);
  });

  it("does not ask in its own pause for focus: the camera is lent for just that", async () => {
    const at = await open(
      night("runFocusPause", (n) => {
        (n.imaging["focus"] as Body)["aid"] = undefined;
        run(n)["focus"] = { verdict: "clearly_out", unit: "arcsec", reading: 9, record: 5 };
      }),
    );
    await tap("Refocus");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(at.told).toEqual(['POST /api/imaging/focus {"star":true}']);
  });
});

describe("before a photograph", () => {
  const there = (edit?: (n: Recorded) => void) =>
    night("runTracking", (n) => {
      moved(n);
      n.imaging["run"] = null;
      n.imaging["focus"] = { unit: "px", record: { tonight: { value: 3, at: T } } };
      for (const s of (n.setup as { steps: Body[] }).steps) if (s["id"] === "imaging_focus") s["state"] = "done";
      edit?.(n);
    });

  it("already on the target, says so, for how long, and asks for just that", async () => {
    const at = await open(there());
    expect(headline()).toBe("On M42");
    expect(screen.getByRole("button", { pressed: true }).textContent).toMatch(/^2 h/);
    await tap("Photograph M42");
    expect(at.told).toEqual([
      'PUT /api/session {"target":"M42"}',
      'POST /api/imaging/run {"duration_s":7200,"keep_subs":true}',
    ]);
  });

  it("keeps the length that was picked before going there first", async () => {
    const at = await open(there());
    await tap("Choose");
    await press(row(/^Orion Nebula/));
    await tap("Choose M42");
    await press(row(/^1 h/));
    await tap("Go there first");
    await waitFor(() => expect(headline()).toBe("On M42"));
    await tap("Photograph M42");
    expect(at.told.at(-1)).toBe('POST /api/imaging/run {"duration_s":3600,"keep_subs":true}');
  });

  it("says that the camera is not cooled while that can still be put right", async () => {
    await open(
      there((n) => {
        n.imaging["settings"] = { ...(n.imaging["settings"] as Body), exposure_ms: 12500, gain: 120, cooler_on: false };
      }),
    );
    await tap("Choose");
    await press(row(/^Orion Nebula/));
    await tap("Choose M42");
    expect(row(/^Each photo/).textContent).toBe("Each photo12.5 s, gain 120, not cooled");
  });
});

describe("during a photograph", () => {
  const stacking = (edit: (n: Recorded) => void) =>
    night("runStacking", (n) => {
      run(n)["focus"] = { verdict: "good", unit: "arcsec", reading: 5, record: 5 };
      edit(n);
    });

  it("says that the camera is not cooled", async () => {
    await open(stacking(() => {}));
    expect(line()).toMatch(/Focus sharp.*camera not cooled\.$/);
  });

  it("notices stars that have grown since its own check, and offers to put that right", async () => {
    await open(stacking((n) => ((n.imaging["stack"] as Body)["focus_median_arcsec"] = 7.4)));
    expect(line()).toMatch(/gone soft since it began/);
    expect(line()).not.toMatch(/Focus sharp/);
    expect(button("Focus again")).toBeTruthy();
  });

  it("says nothing of the focus where the target's own glow has misled the check", async () => {
    const wide = (reading: number) =>
      stacking((n) => (run(n)["focus"] = { verdict: "clearly_out", unit: "arcsec", reading, record: 5 }));
    await open(wide(7));
    expect(line()).toMatch(/none thrown away\. Tracking/);
    cleanup();
    await open(wide(9));
    expect(line()).toMatch(/ Focus is out, \d+\.\d px\.$/);
  });

  it("leaves alone what a windy night does to them", async () => {
    await open(stacking((n) => ((n.imaging["stack"] as Body)["focus_median_arcsec"] = 6.4)));
    expect(line()).toMatch(/Focus sharp/);
    expect(screen.queryByRole("button", { name: "Focus again" })).toBeNull();
  });
});

describe("after a photograph", () => {
  const ended = (reason: string, stacked: number) =>
    night("runEnded", (n) => {
      run(n)["ended"] = { ...(run(n)["ended"] as Body), reason, saved: stacked > 0, message: "" };
      run(n)["subs"] = { stacked, dropped: {} };
      if (stacked === 0) n.imaging["stack"] = null;
    });
  const main = () => document.querySelector("footer.act button")?.textContent;

  it("leads on to the next target once it is done", async () => {
    await open(ended("duration_limit", 8));
    expect(main()).toBe("Next target");
    // It would begin a new picture, and the button says that.
    expect(button("Shoot again")).toBeTruthy();
  });

  it("leads back to the same one when it was broken off or has nothing to show", async () => {
    const at = await open(ended("focus_timeout", 3));
    expect(main()).toBe("Photograph M42 again");
    expect(button("Next target")).toBeTruthy();
    // Where its photos were too short for enough stars, it takes longer ones.
    at.now = ended("subs_failing", 3);
    await waitFor(() => expect(headline()).toBe("Too few stars in its photos"));
    expect(main()).toBe("Photograph it again");
    expect(button("Next target")).toBeTruthy();
  });

  it("is as long again as that one was, whatever was picked on this phone for another", async () => {
    const at = await open(ended("focus_timeout", 3));
    const { duration_s } = (at.now.imaging["run"] as { settings: Body }).settings;
    await act(async () => setUi({ seconds: 3600 }));
    await tap("Photograph M42 again");
    await waitFor(() => expect(at.told.at(-1)).toMatch(/^POST \/api\/imaging\/run /));
    expect(JSON.parse(at.told.at(-1)!.replace(/^[^{]*/, ""))).toMatchObject({ duration_s });
  });

  describe("whose photos were too short", () => {
    const longer = async (n: Recorded) => {
      const at = await open(n);
      at.answer["PUT /api/imaging/settings"] = () => {
        Object.assign(at.now.imaging["settings"] as Body, { exposure_ms: 2000 });
        return at.now.imaging;
      };
      at.answer["DELETE /api/imaging/run"] = () => {
        Object.assign(at.now.imaging, ended("stopped", 5).imaging);
        return at.now.imaging;
      };
      return at;
    };
    const LONGER = 'PUT /api/imaging/settings {"exposure_ms":2000}';

    it("leads to the viewfinder with the next length picked, and to what the camera sees with that", async () => {
      const at = await longer(ended("subs_failing", 3));
      await tap("Photograph it again");
      // One order after the other, or it would look with the short one.
      await waitFor(() => expect(at.told).toEqual([LONGER, "POST /api/imaging/frame"]));
      expect(location.hash).toBe("#aim");
      expect(row(/^Each photo/).textContent).toMatch(/^Each photo2 s, /);
      expect(main()).toBe("Photograph M42");
    });

    it("leads to its own page where the telescope has let go of it since", async () => {
      const gone = ended("subs_failing", 3);
      gone.session["track"] = { ...(gone.session["track"] as Body), wanted: false, state: "off" };
      const at = await longer(gone);
      await tap("Photograph it again");
      await waitFor(() => expect(location.hash).toBe("#choose/M42"));
      expect(at.told).toEqual([LONGER]);
    });

    it("offers that while it goes on as well, and saves what there is first", async () => {
      const at = await longer(night("runStacking"));
      await passes(at, 40, (n) => {
        const stack = n.imaging["stack"] as { stacked: number; dropped: Body };
        stack.stacked += 4;
        stack.dropped["too_few_stars"] = 8;
      });
      expect(line()).toMatch(/8 of the last 12 had too few stars\.$/);
      await tap("Longer photos");
      await press(within(screen.getByRole("dialog")).getByRole("button", { name: "Longer photos" }));
      await waitFor(() => expect(at.told).toEqual(["DELETE /api/imaging/run", LONGER, "POST /api/imaging/frame"]));
      expect(location.hash).toBe("#aim");
    });
  });

  it("ends the night with one button: nothing is followed any more, and the camera may get warm", async () => {
    const at = await open(
      night("runEnded", (n) => {
        Object.assign(n.imaging["settings"] as Body, { cooler_on: true, set_temp_c: -10 });
        Object.assign(n.imaging["status"] as Body, { temp_c: -10, set_temp_c: -10, cooler_power: 40 });
      }),
    );
    at.answer["POST /api/track"] = () => {
      at.now.session["track"] = { ...(at.now.session["track"] as Body), wanted: false, state: "off" };
      return at.now.session;
    };
    at.answer["PUT /api/imaging/settings"] = () => {
      Object.assign(at.now.imaging["settings"] as Body, { cooler_on: false });
      return at.now.imaging;
    };
    await tap("End the night");
    await waitFor(() => expect(headline()).toBe("It stands still"));
    expect(at.told).toEqual(['POST /api/track {"on":false}', 'PUT /api/imaging/settings {"cooler_on":false}']);
    expect(line()).toMatch(/^The cooler is off\. Cap the tube before \d+:\d\d\s[AP]M\.$/);
    // Nobody is done for good.
    expect(main()).toBe("Next target");
  });

  it("offers something else next, even when the telescope has let go of it", async () => {
    await open(
      night("runEnded", (n) => {
        moved(n);
        run(n)["ended"] = { ...(run(n)["ended"] as Body), at: T - 60 };
        n.session["track"] = { ...(n.session["track"] as Body), wanted: false, state: "off" };
      }),
    );
    await tap("Next target");
    expect(main()).toMatch(/^Choose /);
    expect(main()).not.toBe("Choose M42");
  });

  it("is still news on the other steps until its own screen has been up", async () => {
    const at = await open(night("runStacking"));
    await tap("Choose");
    at.now = night("runEnded");
    await waitFor(() => expect(row(/^M42 is done/)).toBeTruthy(), { timeout: 3000 });
    await press(row(/^M42 is done/));
    expect(headline()).toBe("M42 is done");
    await tap("Choose");
    expect(screen.queryByRole("button", { name: /^M42 is done/ })).toBeNull();
  });

  it("cut short by the telescope's computer, it says what is left of it", async () => {
    await open(
      night("focused", (n) => {
        n.session.time = Date.UTC(2026, 0, 16, 4, 0) / 1000;
        n.imaging["run"] = null;
        n.imaging["unfinished_run"] = "runs/2026-01-16T02-48-35Z-NGC-281";
      }),
    );
    expect(headline()).toBe("NGC 281 was cut short");
    expect(line()).toMatch(/on its disk, not stacked/);
  });
});

describe("the search", () => {
  const back = () =>
    act(async () => {
      const there = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
      history.back();
      await there;
    });
  const type = (words: string) =>
    act(async () => void fireEvent.change(screen.getByRole("searchbox"), { target: { value: words } }));

  it("is closed by the phone's back button, and by nothing it leads to", async () => {
    await open(night("focused", moved));
    await tap("Search");
    await type("m81");
    await back();
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(button("Choose M42")).toBeTruthy();
    await tap("Search");
    await type("m81");
    await tap("Choose M81");
    await later(30);
    expect(headline()).toMatch(/Bode/);
    await back();
    expect(button("Choose M81")).toBeTruthy();
  });

  it("stays when the menu over it is closed", async () => {
    await open(night("focused", moved));
    await tap("Search");
    await type("m81");
    await tap("More");
    await back();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("searchbox")).toBeTruthy();
    await back();
    expect(screen.queryByRole("searchbox")).toBeNull();
  });
});

describe("what is typed into the search", () => {
  const type = (words: string) =>
    act(async () => void fireEvent.change(screen.getByRole("searchbox"), { target: { value: words } }));

  it("can be a name, a planet or a place in the sky, and it says so before anything is typed", async () => {
    await open(night("focused", moved));
    await tap("Search");
    expect(screen.getByText(/^The Moon and planets work too, and places in the sky/)).toBeTruthy();
    await type("m81");
    expect(screen.queryByText(/planets work too/)).toBeNull();
  });

  it("is asked for again when the telescope's computer did not answer", async () => {
    const at = await open(night("focused", moved));
    await tap("Search");
    at.down = true;
    await type("sh2-101");
    await waitFor(() => expect(screen.getByText("No answer from the telescope. Trying again.")).toBeTruthy());
    at.down = false;
    await waitFor(() => expect(screen.getAllByText(/^Nothing by that name/).length).toBeGreaterThan(0));
    expect(screen.queryByText(/^No answer/)).toBeNull();
  });
});

describe("a setting with a number", () => {
  const sheet = async () => {
    const at = await open(night("focused", moved));
    await press(row(/^Orion Nebula/));
    await tap("Choose M42");
    await tap(/^Each photo/);
    return at;
  };
  const type = async (name: string, words: string, key: string) => {
    const field = screen.getByRole("textbox", { name });
    await act(async () => void fireEvent.change(field, { target: { value: words } }));
    await act(async () => void fireEvent.keyDown(field, { key }));
    if (key === "Enter") await act(async () => void fireEvent.blur(field));
  };
  const set = (at: { told: string[] }) => at.told.filter((t) => t.startsWith("PUT /api/imaging/settings"));

  it("can be typed, and is no more than the camera can do", async () => {
    const at = await sheet();
    await tap(/^Gain: 120/);
    await type("Gain", "252", "Enter");
    await waitFor(() => expect(set(at)).toEqual(['PUT /api/imaging/settings {"gain":252}']));
    await tap(/^Gain: 120/);
    await type("Gain", "900", "Enter");
    await waitFor(() => expect(set(at).at(-1)).toBe('PUT /api/imaging/settings {"gain":300}'));
    await tap(/^Seconds for each photo/);
    await type("Seconds for each photo", "0,5 s", "Enter");
    await waitFor(() => expect(set(at).at(-1)).toBe('PUT /api/imaging/settings {"exposure_ms":500}'));
    await tap("Done");
  });

  it("stays as it was when the typing is given up, and so does the sheet", async () => {
    const at = await sheet();
    await tap(/^Gain: 120/);
    await type("Gain", "252", "Escape");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("dialog")).toBeTruthy();
    await tap(/^Gain: 120/);
    await type("Gain", "no idea", "Enter");
    expect(set(at)).toEqual([]);
  });
});

describe("the last step", () => {
  const last = () => button("Shoot") as HTMLButtonElement;

  it("leads nowhere while nobody knows where the telescope points, and then to what the camera sees there", async () => {
    const at = await open(night("siteSet"));
    expect(last().disabled).toBe(true);
    at.now = night("focused");
    await waitFor(() => expect(last().disabled).toBe(false));
    await press(last());
    expect(headline()).toBe("Standing still");
  });

  it("is the way back to a photograph under way", async () => {
    await open(night("runStacking"));
    await tap("Choose");
    expect(last().disabled).toBe(false);
    await press(last());
    expect(headline()).toMatch(/ left$/);
  });
});

describe("the list", () => {
  it("picks one of what a filter leaves, and keeps one that passes it", async () => {
    await open(night("focused", moved));
    const main = () => document.querySelector("footer.act button")?.textContent;
    expect(main()).toBe("Choose M42");
    await tap("Galaxies");
    expect(main()).toMatch(/^Choose /);
    expect(main()).not.toBe("Choose M42");
    const galaxy = main();
    expect(document.querySelectorAll('.row[aria-current="true"]')).toHaveLength(1);
    await tap("All");
    await press(row(/^Orion Nebula/));
    await tap("Nebulae");
    expect(main()).toBe("Choose M42");
    await tap("Galaxies");
    expect(main()).toBe(galaxy);
  });

  it("has no button for a name that nothing goes by", async () => {
    await open(night("focused", moved));
    await tap("Search");
    await act(async () => void fireEvent.change(screen.getByRole("searchbox"), { target: { value: "moon base" } }));
    await waitFor(() => expect(screen.getAllByText(/^Nothing by that name/).length).toBeGreaterThan(0));
    await later(300);
    expect(document.querySelector("footer.act button")).toBeNull();
  });
});

describe("the album", () => {
  const print = (photos: number, at: number) => ({ url: `data:,${photos}`, w: 1, h: 1, at, photos });

  it("keeps the picture with more photos in it", async () => {
    const { keepPrint, printOf } = await import("../parts/album");
    keepPrint("M33", print(96, T));
    keepPrint("M33", print(3, T + H));
    expect(printOf("M33")?.photos).toBe(96);
    keepPrint("M33", print(120, T + 2 * H));
    expect(printOf("M33")?.photos).toBe(120);
    // However it was framed, it is a picture of M33.
    keepPrint("M33 12' W 3.5' N", print(200, T + 3 * H));
    expect([printOf("M33")?.photos, printOf("M33 8' E")?.photos]).toEqual([200, 200]);
  });
});
