// How long it goes on: four lengths, of which the last is an hour that can be typed, and the few minutes that begin at
// once where the telescope stands. The console neither ends those nor looks after them, so the page does.
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clock } from "../words";
import { fresh, headline, later, night, open, press, staying, stop, tap, type Body, type Recorded } from "./page";
import nights from "./nights.json";

fresh();
beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  localStorage.clear();
});
afterEach(async () => {
  cleanup();
  await later(30);
});

/** 10 PM on a December evening on the east coast of the United States, when M42 is up till four. */
const T = Date.UTC(2026, 11, 23, 3) / 1000;
const M42 = structuredClone(nights.runTracking.session.target) as unknown as Body;
const M45 = { ...M42, id: "NGC 1432", messier: "M45", common_names: ["Pleiades"], ra_deg: 56.75, dec_deg: 24.1 };

/**
 * The telescope follows M42 and the camera is ready, at a console that stacks the way the real one does: it answers with
 * what it has made of an order, takes a photo when a test says so, and never ends anything by itself.
 */
async function begin({ off = 2, place = "#choose/M42", edit, answer }: Begin = {}) {
  history.replaceState(null, "", `/${place}`);
  const at = await open(
    night("runTracking", (n) => {
      n.session.time = T;
      n.session["site"] = { lat_deg: 35, lon_deg: -75 };
      n.session["track"] = {
        wanted: true,
        state: "tracking",
        target: M42,
        readout: { rms_arcsec: 1, distance_arcsec: off },
      };
      n.imaging["focus"] = { unit: "px", record: { tonight: { value: 3, at: T } } };
      n.imaging["run"] = undefined;
      n.imaging["stack"] = undefined;
      for (const step of (n.setup as { steps: Body[] }).steps)
        if (["equipment", "first_solve", "imaging_focus"].includes(String(step["id"]))) step["state"] = "done";
      edit?.(n);
    }),
    { answer },
  );
  const stack = () => at.now.imaging["stack"] as Body;
  const said = () => JSON.parse(/\{.*/.exec(at.told.at(-1)!)![0]) as Body;
  at.answer["PUT /api/imaging/settings"] = () => {
    Object.assign(at.now.imaging["settings"] as Body, said());
    return at.now.imaging;
  };
  at.answer["POST /api/imaging/stack"] = () => {
    if (at.now.imaging["stack"] != null && stack()["state"] === "stacking")
      Object.assign(stack()["options"] as Body, said());
    else
      at.now.imaging["stack"] = {
        ...structuredClone(nights.runStacking.imaging.stack),
        id: `2026-12-23T03-00-${String(at.now.session.time - T).padStart(2, "0")}Z-M42`,
        started_at: at.now.session.time,
        options: { gains: [1, 1, 1], stretch: 10, ...said() },
        taken: 0,
        stacked: 0,
        preview: undefined,
        reference: undefined,
      };
    return at.now.imaging;
  };
  at.answer["DELETE /api/imaging/stack"] = () => {
    Object.assign(stack(), { state: "ended", ended_reason: "stopped", ended_at: at.now.session.time });
    return at.now.imaging;
  };
  return {
    at,
    stack,
    /** So many seconds later it has so many photos, and the page asks how it stands. */
    async pass(seconds: number, photos?: number) {
      at.now.session.time += seconds;
      if (photos != null)
        Object.assign(stack(), { taken: photos, stacked: photos, preview: "/api/imaging/stack/preview.jpg?n=1" });
      await look();
    },
    /** What it was asked to do with the camera and the mount. */
    orders: () => at.told.filter((t) => !t.startsWith("PUT /api/session")),
  };
}
interface Begin {
  /** How far off M42 it still is, in arcseconds. */
  off?: number;
  place?: string;
  edit?: (n: Recorded) => void;
  /** What it answers from the first moment on, where that is not the night itself. */
  answer?: Record<string, () => unknown>;
}
/** Ask the console again at once, as a phone does that is taken out of a pocket. */
const look = () => act(async () => void document.dispatchEvent(new Event("visibilitychange")));
/** Open another target's page, or this one's again. */
const page = async (target: string) => {
  history.replaceState(null, "", `/#choose/${target}`);
  await act(async () => void window.dispatchEvent(new PopStateEvent("popstate")));
};

const lengths = () => within(screen.getByRole("group", { name: "How long" }));
const pick = (name: RegExp) => press(lengths().getByRole("button", { name }));
const line = () => document.querySelector("header.say p")?.textContent ?? "";
const rows = () => [...document.querySelectorAll(".gear li")].map((row) => row.textContent);
const offered = () => [...document.querySelectorAll(".act button, .others button")].map((b) => b.textContent);
const five = async () => {
  await pick(/^5 min/);
  await tap("Photograph M42");
};

describe("how long", () => {
  const all = () => [...document.querySelectorAll(".lengths > *")].map((b) => b.textContent!.replace(/\s/g, " "));
  const at = (seconds: number) => clock(T + seconds).replace(/\s/g, " ");
  /** An hour that is `seconds` away, as it is typed on a pad that has only digits: 1205 for 12:05 AM. */
  const digits = (seconds: number) => clock(T + seconds).replace(/\D/g, "");
  /** Five past midnight there, and seven in the morning. */
  const [SOON, LATE] = [7500, 9 * 3600];

  it("is five minutes, an hour or two, or until it is low, each with its hour", async () => {
    await begin();
    expect(all().slice(0, 3)).toEqual([`5 min${at(300)}`, `1 h${at(3600)}`, `2 h${at(7200)}`]);
    expect(all()[3]).toMatch(/^Until it's low\d+:\d\d [AP]M$/);
  });

  it("can be until an hour that somebody types, once the last one is picked", async () => {
    const { orders } = await begin();
    await pick(/^Until/);
    await later(550);
    await tap(/^Until it's low .*Type another hour/);
    const field = screen.getByRole<HTMLInputElement>("textbox");
    expect(field.inputMode).toBe("decimal");
    await act(async () => void fireEvent.change(field, { target: { value: digits(SOON) } }));
    // Before it counts the page says how it is read.
    expect(lengths().getByText(`Until ${at(SOON)}`)).toBeTruthy();
    await act(async () => void fireEvent.blur(field));
    expect(all()[3]).toBe(`Until${at(SOON)}`);
    await staying();
    await tap("Photograph M42");
    expect(orders().at(-1)).toBe(`POST /api/imaging/run {"duration_s":${SOON},"keep_subs":true}`);
  });

  it("is as long as it is up again for an hour after that, and for none at all", async () => {
    await begin();
    await pick(/^Until/);
    await later(550);
    for (const typed of [digits(LATE), ""]) {
      await tap(/Type another hour/);
      const field = screen.getByRole("textbox");
      await act(async () => void fireEvent.change(field, { target: { value: digits(SOON) } }));
      await act(async () => void fireEvent.blur(field));
      expect(all()[3]).toBe(`Until${at(SOON)}`);
      await tap(/Type another hour/);
      const again = screen.getByRole("textbox");
      await act(async () => void fireEvent.change(again, { target: { value: typed } }));
      expect(lengths().getByText("Until it's low")).toBeTruthy();
      await act(async () => void fireEvent.blur(again));
      expect(all()[3]).toMatch(/^Until it's low/);
    }
  });

  it("opens no keyboard for the second tap of a double one, and none at all for the others", async () => {
    await begin();
    await pick(/^Until/);
    await pick(/^Until/);
    expect(screen.queryByRole("textbox")).toBeNull();
    await pick(/^1 h/);
    await later(550);
    await pick(/^1 h/);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("goes by the hour no more once another length is picked", async () => {
    await begin();
    await pick(/^Until/);
    await later(550);
    await tap(/Type another hour/);
    const field = screen.getByRole("textbox");
    await act(async () => void fireEvent.change(field, { target: { value: digits(SOON) } }));
    await act(async () => void fireEvent.blur(field));
    await pick(/^2 h/);
    expect(all()[3]).toMatch(/^Until it's low/);
  });
});

describe("while a photograph gets ready", () => {
  const says = async (exposure_ms: number, by = "page") => {
    history.replaceState(null, "", "/");
    await open(
      night("runCentring", (n) => {
        Object.assign(n.imaging["settings"] as Body, { exposure_ms });
        Object.assign(n.imaging["run"] as Body, { by });
      }),
    );
    const said = line();
    cleanup();
    return said;
  };

  it("somebody is asked to stay by it, for as long as that can take", async () => {
    expect(await says(5000)).toBe("Stay until the first photo is in, up to 4 min.");
    // Four photos or so are taken before the first one that counts.
    expect(await says(30_000)).toBe("Stay until the first photo is in, up to 10 min.");
    // Whoever has a whole list photographed has gone to bed.
    expect(await says(5000, "plan")).not.toMatch(/Stay/);
  });
});

describe("five minutes of what the telescope is on", () => {
  it("begin at once, without a move or a look at the focus", async () => {
    const { orders, pass } = await begin();
    await five();
    await waitFor(() => expect(headline()).toBe("5 min left"));
    // For a phone that falls asleep the console has a number to end it by.
    expect(orders()).toEqual(['POST /api/imaging/stack {"subs":100}']);
    expect(line()).toMatch(/^Taking the first photo\./);
    await pass(120, 40);
    await waitFor(() => expect(headline()).toBe("3 min left"));
    expect(line()).toMatch(/^40 photos, .+ of light, none thrown away\./);
    expect(offered()).toContain("End and save");
  });

  it("are a whole photograph where it has to go there first", async () => {
    const { orders } = await begin({ edit: (n) => void ((n.session["track"] as Body)["target"] = M45) });
    await five();
    await waitFor(() => expect(orders()).toEqual(['POST /api/imaging/run {"duration_s":300,"keep_subs":true}']));
  });

  it("take the length that this phone keeps, and are as many photos as that makes", async () => {
    localStorage.setItem(
      "finder.last",
      JSON.stringify({ of: "x", exposure_ms: 5000, gain: 120, camera: "simulated imaging camera" }),
    );
    const { orders } = await begin();
    await five();
    await waitFor(() =>
      expect(orders()).toEqual([
        'PUT /api/imaging/settings {"exposure_ms":5000}',
        'POST /api/imaging/stack {"subs":42}',
      ]),
    );
  });

  it("wait until the telescope has come to rest, and can be called off till then", async () => {
    const { at, orders, pass } = await begin({ off: 40 });
    await five();
    await waitFor(() => expect(rows()).toEqual(["Follow M42Settling", expect.stringMatching(/^Photograph5 min, to /)]));
    expect(line()).toBe("Stay until the first photo is in.");
    await tap("Cancel");
    await waitFor(() => expect(headline()).toBe("On M42"));
    expect(orders()).toEqual([]);
    await page("M42");
    await five();
    await waitFor(() => expect(rows()).toHaveLength(2));
    ((at.now.session["track"] as Body)["readout"] as Body)["distance_arcsec"] = 3;
    await pass(4);
    await waitFor(() => expect(orders()).toEqual(['POST /api/imaging/stack {"subs":100}']));
    await waitFor(() => expect(headline()).toBe("5 min left"));
  });

  it("are over when the time is, also when nobody has looked for hours", async () => {
    const { orders, pass } = await begin();
    await five();
    await waitFor(() => expect(headline()).toBe("5 min left"));
    await pass(299, 90);
    await waitFor(() => expect(headline()).toMatch(/left$/));
    expect(orders()).not.toContain("DELETE /api/imaging/stack");
    await pass(7000);
    await waitFor(() => expect(headline()).toBe("M42 is done"));
    expect(line()).toMatch(/^90 photos, .+ of light\. It still follows M42\.$/);
    expect(orders().filter((o) => o.startsWith("DELETE"))).toEqual(["DELETE /api/imaging/stack"]);
  });

  it("are known to this phone once it has dropped the page", async () => {
    const first = await begin();
    await five();
    await waitFor(() => expect(headline()).toBe("5 min left"));
    await first.pass(60, 50);
    const stack = structuredClone(first.stack());
    cleanup();
    const again = await begin({
      place: "",
      edit: (n) => void ((n.imaging["stack"] = stack), (n.session.time = T + 60)),
    });
    await waitFor(() => expect(headline()).toBe("4 min left"));
    await again.pass(240);
    await waitFor(() => expect(headline()).toBe("M42 is done"));
  });

  it("are another phone's to end", async () => {
    const stack = {
      ...structuredClone(nights.runStacking.imaging.stack),
      started_at: T,
      id: "2026-12-23T03-00-00Z-M42",
    };
    const { orders, pass } = await begin({ place: "", edit: (n) => void (n.imaging["stack"] = stack) });
    // One begun in the chat, and without a word of when it is to end.
    await waitFor(() => expect(headline()).toBe("Photographing here"));
    await pass(7000, 900);
    await waitFor(() => expect(line()).toMatch(/^900 photos/));
    expect(orders()).toEqual([]);
  });

  it("are known by their target, whichever of the console's answers comes first", async () => {
    const stack = {
      ...structuredClone(nights.runStacking.imaging.stack),
      ...{ id: "2026-12-23T02-55-00Z-M42", started_at: T - 320, taken: 24, stacked: 24 },
      ...{ state: "ended", ended_reason: "stopped", ended_at: T - 20 },
    };
    // Another phone's, so this one goes by what the telescope is on, and that is the last thing it hears of.
    const last = async () => void (await new Promise((then) => setTimeout(then, 300)));
    await begin({
      place: "",
      edit: (n) => void (n.imaging["stack"] = stack),
      answer: { "/api/session": last },
    });
    // The camera is asked again only seconds later.
    await waitFor(() => expect(headline()).toBe("24 photos of M42"), { timeout: 1200 });
  });

  it("get more photos where those come fast, so that they last their time", async () => {
    const { orders, pass } = await begin();
    await five();
    await waitFor(() => expect(headline()).toBe("5 min left"));
    await pass(20, 20);
    await waitFor(() => expect(orders().at(-1)).toBe('POST /api/imaging/stack {"subs":314}'));
  });

  it("get none where they have just ended somewhere else, or the console would begin anew", async () => {
    const { at, stack, orders, pass } = await begin();
    await five();
    await waitFor(() => expect(headline()).toBe("5 min left"));
    const before = orders().length;
    // This page hears of twenty photos, and the next time that it asks they have ended.
    let asked = 0;
    at.answer["/api/imaging"] = () => {
      asked += 1;
      if (asked === 2) Object.assign(stack(), { state: "ended", ended_reason: "stopped", ended_at: T + 20 });
      return at.now.imaging;
    };
    await pass(20, 20);
    await waitFor(() => expect(headline()).toBe("20 photos of M42"));
    expect(orders().slice(before)).toEqual([]);
  });

  it("are ended again where that comes to a new beginning all the same", async () => {
    const { at, stack, orders, pass } = await begin();
    await five();
    await waitFor(() => expect(headline()).toBe("5 min left"));
    const plain = at.answer["POST /api/imaging/stack"]!;
    // They end between the question and the order.
    at.answer["POST /api/imaging/stack"] = () => {
      Object.assign(stack(), { state: "ended", ended_reason: "stopped", ended_at: T + 20 });
      return (plain as () => unknown)() as Body;
    };
    await pass(20, 20);
    await waitFor(() =>
      expect(orders().slice(-2)).toEqual(['POST /api/imaging/stack {"subs":314}', "DELETE /api/imaging/stack"]),
    );
  });

  it("end with what they have once the telescope is sent elsewhere", async () => {
    const { at, orders, pass } = await begin();
    await five();
    await waitFor(() => expect(headline()).toBe("5 min left"));
    await pass(20, 14);
    Object.assign(at.now.session, { target: M45 });
    Object.assign(at.now.session["track"] as Body, { target: M45 });
    await pass(1);
    await waitFor(() => expect(orders().at(-1)).toBe("DELETE /api/imaging/stack"));
    // That screen is about M45 by now, so it is said in passing.
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("M42 ended when the telescope moved. 14 photos are saved."),
    );
    expect(headline()).toBe("On M45");
  });

  it("say so on their own screen where only somebody's hand has moved it", async () => {
    const { at, pass } = await begin();
    await five();
    await waitFor(() => expect(headline()).toBe("5 min left"));
    await pass(20, 14);
    (at.now.session["track"] as Body)["push"] = { state: "moving" };
    await pass(1);
    await waitFor(() => expect(headline()).toBe("M42 ended when the telescope moved"));
    expect(line()).toMatch(/^14 photos are saved\./);
  });

  it("end before the page goes anywhere else, and it asks first", async () => {
    const { orders, pass } = await begin();
    await five();
    await waitFor(() => expect(headline()).toBe("5 min left"));
    await pass(20, 14);
    await page("M45");
    await tap("Photograph M45");
    const asked = screen.getByRole("dialog");
    expect(asked.textContent).toContain("End the photograph of M42?");
    await press(within(asked).getByRole("button", { name: "Photograph M45" }));
    await waitFor(() => expect(orders().at(-1)).toMatch(/^POST \/api\/imaging\/run/));
    expect(orders().at(-2)).toBe("DELETE /api/imaging/stack");
  });

  it("can be ended by hand, and then that is what is said", async () => {
    const { orders, pass } = await begin();
    await five();
    await waitFor(() => expect(headline()).toBe("5 min left"));
    await pass(20, 14);
    await tap("End and save");
    await press(within(screen.getByRole("dialog")).getByRole("button", { name: "End and save" }));
    await waitFor(() => expect(headline()).toBe("14 photos of M42"));
    expect(line()).toMatch(/of light\. It still follows M42\.$/);
    expect(orders().at(-1)).toBe("DELETE /api/imaging/stack");
  });

  it("end with Stop as well, which does not wait for that", async () => {
    const { at, orders, pass } = await begin();
    await five();
    await waitFor(() => expect(headline()).toBe("5 min left"));
    await pass(20, 14);
    // Somebody has begun a move just now.
    at.now.session["goto"] = { state: "slewing", target_id: "NGC 1432", correction: 0 };
    at.answer["DELETE /api/imaging/stack"] = () => at.now.imaging;
    await look();
    await waitFor(() => expect(stop()).not.toBeNull());
    await press(stop()!);
    await waitFor(() => expect(orders()).toContain("DELETE /api/imaging/stack"));
    expect(orders()).toContain("POST /api/stop");
  });

  it("are never begun again by making the picture brighter", async () => {
    const { at, orders, pass } = await begin();
    await five();
    await waitFor(() => expect(headline()).toBe("5 min left"));
    await pass(20, 90);
    const before = orders().length;
    // It has come to its end on another phone, and this one has not heard of that yet.
    const ended = structuredClone(at.now.imaging);
    Object.assign(ended["stack"] as Body, { state: "ended", ended_reason: "stopped", ended_at: T + 21 });
    at.answer["/api/imaging"] = () => ended;
    await tap("Look closer");
    await tap("Clean up");
    fireEvent.input(screen.getByRole("slider", { name: "Brightness" }), { target: { value: 90 } });
    await waitFor(() => expect(localStorage.getItem("finder.looks")).toContain("0.9"));
    await tap("Close");
    await waitFor(() => expect(headline()).toBe("90 photos of M42"));
    expect(
      orders()
        .slice(before)
        .filter((o) => o.startsWith("POST /api/imaging/stack")),
    ).toEqual([]);
  });

  it("are not waited for where the console says no", async () => {
    const { at } = await begin();
    at.refuse.push(["/api/imaging/stack", 409, "the imaging camera is in use by a focus reading"]);
    await five();
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/in use/));
    expect(rows()).toEqual([]);
  });
});
