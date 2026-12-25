// Darks and flats on the whole page: taken, followed from elsewhere, given up, removed, and offered where a photograph
// went without.
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CalibrationMaster, CalibrationSet, ImagingCalibration } from "../api";
import {
  button,
  fresh,
  headline,
  later,
  more,
  night,
  open,
  poke,
  press,
  tap,
  type Body,
  type Name,
  type Recorded,
} from "./page";

fresh();
beforeEach(() => vi.stubGlobal("scrollTo", () => {}));

/** Ten past eight on the evening of 22 December, by the clock on the wall wherever these tests run. */
const T = new Date(2026, 11, 22, 20, 10).getTime() / 1000;
const stamp = (t: number) => new Date(t * 1000).toISOString().replace(/[-:]|\.\d+/g, "");

/** Made with the simulated camera as the recorded nights have it, but cooled. Two days ago, unless `more` says so. */
const master = (kind: "dark" | "flat", more: Partial<CalibrationMaster> = {}): CalibrationMaster => ({
  id: `${kind}-${stamp(more.made_at ?? T - 2 * 86_400)}`,
  kind,
  made_at: T - 2 * 86_400,
  frames: 20,
  checked: true,
  gain: 120,
  offset: 10,
  binning: 1,
  set_temp_c: -10,
  temp_c: -10,
  exposure_ms: kind === "dark" ? 1000 : 195,
  bad_pixels: kind === "dark" ? 12 : null,
  label: kind === "flat" ? "2026-12-20" : null,
  imaging_angle_deg: null,
  model: "simulated imaging camera",
  serial: "SIM-0001",
  width: 1236,
  height: 822,
  origin_x: 0,
  origin_y: 0,
  bits: 16,
  bayer: "RGGB",
  ...more,
});

const line = () => document.querySelector("header.say p")?.textContent ?? "";
/** What is said of what goes on elsewhere, which leads there. */
const away = () => document.querySelector<HTMLElement>(".away button");
const here = () => document.querySelector(".steps [data-here]")?.textContent;
const offered = () => [...document.querySelectorAll(".act button, .others button")].map((b) => b.textContent);
/** Ask the console again at once, as a phone does that is taken out of a pocket. */
const look = () => act(async () => void document.dispatchEvent(new Event("visibilitychange")));

const stopped: CalibrationSet = {
  id: `dark-${stamp(T - 600)}`,
  kind: "dark",
  state: "stopped",
  wanted: 20,
  taken: 0,
  exposure_ms: 1000,
};

interface Begin {
  name?: Name;
  /** Where the page is opened, and whether someone has pressed Start on it before. */
  place?: string;
  begun?: boolean;
  masters?: CalibrationMaster[];
  set?: CalibrationSet;
  edit?: (n: Recorded) => void;
  answer?: Record<string, () => unknown>;
}

/** The page, with a console that takes darks and flats the way the real one does, each step when a test says so. */
async function begin({
  name = "focused",
  place = "#darks",
  begun = true,
  masters = [],
  set,
  edit,
  answer = {},
}: Begin = {}) {
  history.replaceState(null, "", `/${place}`);
  const kept: ImagingCalibration = { masters, ...(set && { set }) };
  const first = night(name, (n) => {
    n.session.time = T;
    n.imaging["calibration"] = kept;
    if (name === "focused") {
      n.imaging["run"] = null;
      n.imaging["focus"] = { unit: "px", record: { tonight: { value: 3, at: T } } };
      for (const step of (n.setup as { steps: Body[] }).steps)
        if (["equipment", "first_solve", "imaging_focus"].includes(String(step["id"]))) step["state"] = "done";
    }
    Object.assign(n.imaging["settings"] as Body, { cooler_on: true, set_temp_c: -10 });
    Object.assign(n.imaging["status"] as Body, { temp_c: -10, set_temp_c: -10 });
    edit?.(n);
  });
  const at = await open(first, { begun, answer });
  let sets = 0;
  const said = () => JSON.parse(/\{.*/.exec(at.told.at(-1)!)![0]) as Record<string, unknown>;
  const take = (more: Partial<CalibrationSet> & Pick<CalibrationSet, "kind" | "state">) => {
    const { exposure_ms } = at.now.imaging["settings"] as { exposure_ms: number };
    kept.set = {
      id: `${more.kind}-${stamp(T + sets++)}`,
      wanted: Number(said()["count"]),
      taken: 0,
      exposure_ms,
      ...more,
    };
    drops(kept.set.id);
    return kept;
  };
  const drops = (id: string) => {
    at.answer[`DELETE /api/imaging/calibration/${id}`] = () => {
      const now = structuredClone(kept);
      // Once they are done, they have the name of the set.
      const made = kept.masters.some((m) => m.id === id);
      kept.masters = kept.masters.filter((m) => m.id !== id);
      if (made) return kept;
      // It says at once that it will, and lets go of the camera a moment later.
      kept.set!.state = "stopped";
      return now;
    };
  };
  for (const { id } of [...masters, ...(set ? [set] : [])]) drops(id);
  Object.assign(at.answer, {
    "/api/imaging/calibration": () => structuredClone(kept),
    "POST /api/imaging/calibration/darks": () => take({ kind: "dark", state: "offset" }),
    "POST /api/imaging/calibration/flats": () => {
      if (said()["darks"] !== true) return take({ kind: "flat", state: "search", exposure_ms: 10 });
      Object.assign(kept.set!, { state: "flat_darks", darks_taken: 0, error: undefined, not_dark: undefined });
      return kept;
    },
    "PUT /api/imaging/settings": () => {
      Object.assign(at.now.imaging["settings"] as Body, said());
      return at.now.imaging;
    },
  });
  /** The camera gets on with it. */
  const step = async (more: Partial<CalibrationSet>, made?: CalibrationMaster) => {
    kept.set = { ...kept.set!, ...more };
    if (made != null) kept.masters = [...kept.masters, { ...made, id: kept.set.id }];
    await look();
  };
  await waitFor(() => expect(headline()).not.toBe(""));
  return { at, kept, step, orders: () => at.told.filter((t) => /calibration|focus|settings|run/.test(t)) };
}

describe("taking darks", () => {
  it("cools the camera, says what to do, counts them, and goes on to the night", async () => {
    const { at, step, orders } = await begin({
      place: "#choose",
      edit: (n) => {
        Object.assign(n.imaging["settings"] as Body, { cooler_on: false, set_temp_c: null });
        Object.assign(n.imaging["status"] as Body, { temp_c: 20, set_temp_c: null });
      },
    });
    await more(/^Camera/, /^Darks and flats/);
    expect(here()).toBe("Darks");
    expect(headline()).toBe("No darks for 1 s photos");
    expect(offered()).toEqual(["Take them warm", "Cool to −10 °C"]);

    await tap("Cool to −10 °C");
    await waitFor(() =>
      expect(line()).toBe("The camera is at 20 °C and has to be at −10 °C first. Cover the telescope meanwhile."),
    );
    expect(offered()).toEqual([]);
    (at.now.imaging["status"] as Body)["temp_c"] = -9.6;
    await look();
    await waitFor(() => expect(line()).toBe("Cover the telescope. 20 dark photos take about 1 min."));

    await tap("Take darks");
    await waitFor(() => expect(line()).toBe("Taking the first of 20 darks. Keep it covered."));
    expect(orders()).toEqual([
      'PUT /api/imaging/settings {"cooler_on":true,"set_temp_c":-10}',
      'POST /api/imaging/calibration/darks {"count":20}',
    ]);
    await step({ state: "frames", taken: 7 });
    await waitFor(() => expect(line()).toBe("7 of 20 darks. Keep it covered."));
    expect(screen.getByText("The camera's last photo")).toBeTruthy();
    expect(headline()).toMatch(/^\d+ s left$/);
    expect(screen.getByText(/^Done \d+:\d\d/)).toBeTruthy();
    // Nothing else can be set meanwhile.
    expect(screen.queryByRole("group", { name: "Darks or flats" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Each photo/ })).toBeNull();

    await step({ state: "done", taken: 20 }, master("dark", { made_at: T + 60 }));
    await waitFor(() => expect(headline()).toBe("Darks are done"));
    await tap("Choose a target");
    expect(here()).toBe("Choose");
    // Whoever saw them end is not told again.
    expect(away()).toBeNull();
  });

  it("is told in one line on every other step, which leads back, also once they are done", async () => {
    const { step } = await begin();
    await tap("Take darks");
    await step({ state: "frames", taken: 3 });
    await tap("Choose");
    await waitFor(() => expect(away()?.textContent).toBe("Taking darks, 3 of 20"));
    await step({ taken: 4 });
    await waitFor(() => expect(away()?.textContent).toBe("Taking darks, 4 of 20"));
    await press(away()!);
    expect(here()).toBe("Darks");
    await tap("Focus");
    await step({ state: "done", taken: 20 }, master("dark", { made_at: T + 60 }));
    await waitFor(() => expect(away()?.textContent).toBe("The 1 s darks are done"));
    await press(away()!);
    expect(headline()).toBe("Darks are done");
    // Those that were taken on the laptop meanwhile are on show, too, not what this phone was on last.
    await tap(/^Flats/);
    await tap("Focus");
    expect(away()).toBeNull();
    await step({ id: `dark-${stamp(T + 9)}`, state: "failed", error: "the camera did not answer" });
    await waitFor(() => expect(away()?.textContent).toBe("The darks came to nothing"));
    await press(away()!);
    expect(headline()).toBe("The darks came to nothing");
    await tap("Focus");
    expect(away()).toBeNull();
  });

  it("opens on them, whoever began them, and also when nobody has pressed Start tonight", async () => {
    const set: CalibrationSet = {
      id: `dark-${stamp(T - 60)}`,
      kind: "dark",
      state: "frames",
      wanted: 30,
      taken: 9,
      exposure_ms: 3000,
    };
    await begin({ place: "", begun: false, set });
    await waitFor(() => expect(line()).toBe("9 of 30 darks. Keep it covered."));
    expect(here()).toBe("Darks");
    // However far this phone's own clock is from the console's.
    expect(headline()).toBe("2 min left");
  });

  it("doesn't take the console's own settings for somebody's, opened in the middle of them", async () => {
    // It begins with a few of the shortest there are.
    const set: CalibrationSet = { ...stopped, id: `dark-${stamp(T - 5)}`, state: "offset", exposure_ms: 3000 };
    const edit = (n: Recorded) => {
      Object.assign(n.imaging["settings"] as Body, { exposure_ms: 0.032 });
      // M42 has to be up, wherever these tests run.
      n.session.time = night("focused").session.time;
    };
    const { step } = await begin({ place: "#choose/M42", set, edit });
    await waitFor(() => expect(button(/^Each photo/).textContent).toBe("Each photo3 s, gain 120, −10 °C"));
    // Nor can they be changed now.
    await tap(/^Each photo/);
    expect(screen.getByText(/^They stay like this until the darks are done at /)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Longer" })).toBeNull();
    await step({ state: "stopped" });
    await waitFor(() => expect(button("Longer")).toBeTruthy());
    await tap("Done");
    await later(30);

    // The light decides how long flats are, and the console does not say what it was before.
    cleanup();
    await begin({
      place: "#choose/M42",
      set: { ...set, id: `flat-${stamp(T)}`, kind: "flat", state: "frames", exposure_ms: 195.3125 },
      edit: (n) => {
        edit(n);
        Object.assign(n.imaging["settings"] as Body, { exposure_ms: 195.3125 });
      },
    });
    await waitFor(() => expect(button(/^Each photo/).textContent).toBe("Each photogain 120, −10 °C"));
  });

  it("reckons by the console's clock, also where that is heard after the camera", async () => {
    let [session, silent] = [{} as unknown, true];
    const set: CalibrationSet = { ...stopped, id: `dark-${stamp(T - 20)}`, state: "frames", taken: 4 };
    await begin({
      set,
      edit: (n) => void (session = n.session),
      answer: {
        "/api/session": () => {
          if (silent) throw new Error("not yet");
          return session;
        },
      },
    });
    silent = false;
    await look();
    await waitFor(() => expect(line()).toBe("4 of 20 darks. Keep it covered."));
    expect(headline()).toMatch(/^5\d s left$/);
  });

  it("says what went wrong once, and is ready to begin again after that", async () => {
    const { kept, step } = await begin();
    const wrong = { state: "failed", error: "the camera did not answer" } as const;
    await tap("Take darks");
    await step(wrong);
    await waitFor(() => expect(headline()).toBe("The darks came to nothing"));
    await tap("Focus");
    expect(away()).toBeNull();
    await more(/^Camera/, /^Darks and flats/);
    expect(headline()).toBe("No darks for 1 s photos");
    // The same again is news again.
    await tap("Take darks");
    await step(wrong);
    await waitFor(() => expect(headline()).toBe("The darks came to nothing"));
    await tap("Focus");
    // Not on a page that was loaded again, though.
    cleanup();
    await begin({ set: kept.set! });
    await waitFor(() => expect(headline()).toBe("No darks for 1 s photos"));
  });

  it("is content with less where the camera gets no colder", async () => {
    const { at, orders } = await begin({ edit: (n) => Object.assign(n.imaging["status"] as Body, { temp_c: -6.2 }) });
    await waitFor(() => expect(line()).toMatch(/^The camera is at −6 °C and has to be at −10 °C first\./));
    expect(offered()).toEqual([]);
    at.now.session.time += 130;
    await look();
    await tap("Stay at −6 °C");
    await waitFor(() => expect(headline()).toBe("No darks for 1 s photos"));
    await waitFor(() => expect(offered()).toEqual(["Take darks"]));
    expect(orders()).toEqual(['PUT /api/imaging/settings {"cooler_on":true,"set_temp_c":-6}']);
  });

  it("says that light gets in, and takes them all the same when told to", async () => {
    const { step, orders } = await begin();
    await tap("Take darks");
    await step({
      state: "failed",
      not_dark: true,
      error: "the darks are not dark: one reads 400 against an offset level of 160; cover the telescope",
    });
    await waitFor(() => expect(headline()).toBe("Light is getting in"));
    await tap("Take them anyway");
    await waitFor(() => expect(line()).toMatch(/^Taking the first/));
    expect(orders().at(-1)).toBe('POST /api/imaging/calibration/darks {"count":20,"anyway":true}');
  });

  it("lets the photo come in first that somebody else is having taken", async () => {
    const { at, orders } = await begin();
    const frame = { id: 90, state: "exposing", purpose: "frame", exposure_ms: 5000, requested_at: T };
    at.now.imaging["frame"] = frame;
    await tap("Take darks");
    await later(700);
    expect([orders(), button("Take darks").getAttribute("aria-busy")]).toEqual([[], "true"]);
    at.now.imaging["frame"] = { ...frame, state: "saved" };
    await waitFor(() => expect(orders()).toEqual(['POST /api/imaging/calibration/darks {"count":20}']));
  });

  it("says why the console will not, in words for the person at the telescope", async () => {
    const { at } = await begin();
    at.refuse.push(["/api/imaging/calibration/darks", 409, "a set of darks or flats is running"]);
    await tap("Take darks");
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toMatch(
        /^It is taking darks or flats\. Let it finish, or cancel that/,
      ),
    );
  });
});

describe("giving darks up", () => {
  it("asks nothing before the first one is in, and what is lost after that", async () => {
    const { step, orders } = await begin();
    await tap("Take darks");
    await waitFor(() => expect(line()).toMatch(/^Taking the first/));
    await tap("Cancel");
    await waitFor(() => expect(headline()).toBe("No darks for 1 s photos"));
    expect(orders().at(-1)).toMatch(/^DELETE \/api\/imaging\/calibration\/dark-/);

    await tap("Take darks");
    await step({ state: "frames", taken: 5 });
    await tap("Cancel");
    expect(within(screen.getByRole("dialog")).getByText("The 5 so far are lost.")).toBeTruthy();
    const before = orders().length;
    await tap("Keep going");
    expect(orders()).toHaveLength(before);
    await tap("Cancel");
    await tap("Stop taking them");
    await waitFor(() => expect(headline()).toBe("No darks for 1 s photos"));
    expect(orders()).toHaveLength(before + 1);
  });

  it("asks before the camera is wanted for something else, and lets go of it first", async () => {
    const { step, orders } = await begin();
    await tap("Take darks");
    await step({ state: "frames", taken: 5 });
    await tap("Focus");
    await tap("Focus again");
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("heading").textContent).toBe("Stop taking darks?");
    await press(dialog.getByRole("button", { name: "Focus the camera" }));
    await waitFor(() => expect(orders().at(-1)).toMatch(/^POST \/api\/imaging\/focus/));
    expect(orders().at(-2)).toMatch(/^DELETE \/api\/imaging\/calibration\/dark-/);
  });

  it("does nothing after them once Stop was pressed", async () => {
    const { at, kept, step, orders } = await begin();
    await tap("Take darks");
    await step({ state: "frames", taken: 5 });
    at.answer[`DELETE /api/imaging/calibration/${kept.set!.id}`] = () => structuredClone(kept);
    await tap("Focus");
    await tap("Focus again");
    await tap("Focus the camera");
    await waitFor(() => expect(orders().at(-1)).toMatch(/^DELETE/));
    await more(/^Stop the telescope/);
    await step({ state: "stopped" });
    await later(250);
    expect(orders().at(-1)).toMatch(/^DELETE/);
  });

  it("keeps those that were done before that was heard", async () => {
    const { kept, step, orders } = await begin();
    await tap("Take darks");
    await step({ state: "frames", taken: 19 });
    await tap("Cancel");
    const yes = button("Stop taking them");
    await waitFor(() => expect(yes.dataset["late"]).toBeUndefined());
    kept.masters.push(master("dark", { id: kept.set!.id, made_at: T + 60 }));
    Object.assign(kept.set!, { state: "done", taken: 20 });
    await poke(yes);
    await waitFor(() => expect(headline()).toBe("Darks are done"));
    expect(orders().filter((t) => t.startsWith("DELETE"))).toEqual([]);
  });

  it("waits for those that are all in, instead of asking", async () => {
    const { step, orders } = await begin();
    await tap("Take darks");
    await step({ state: "frames", taken: 20 });
    await waitFor(() => expect(headline()).toBe("Putting them together"));
    expect(offered()).toEqual([]);
    await tap("Focus");
    await tap("Focus again");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(line()).toBe("It begins as soon as the last ones are put together."));
    expect(orders().at(-1)).toMatch(/^POST .*darks/);
    await step({ state: "done" }, master("dark", { made_at: T + 60 }));
    await waitFor(() => expect(orders().at(-1)).toMatch(/^POST \/api\/imaging\/focus/));
    expect(orders().filter((t) => t.startsWith("DELETE"))).toEqual([]);
  });

  it("sends the next order only when the camera is free", async () => {
    const { at, kept, step, orders } = await begin();
    await tap("Take darks");
    await step({ state: "frames", taken: 5 });
    // It is in the middle of a photo, and says so.
    at.answer[`DELETE /api/imaging/calibration/${kept.set!.id}`] = () => kept;
    await tap("Focus");
    await tap("Focus again");
    await tap("Focus the camera");
    await later(300);
    expect(orders().at(-1)).toMatch(/^DELETE/);
    await step({ state: "stopped" });
    await waitFor(() => expect(orders().at(-1)).toMatch(/^POST \/api\/imaging\/focus/));
  });

  it("puts the question away when they end by themselves", async () => {
    const { step } = await begin();
    await tap("Take darks");
    await step({ state: "frames", taken: 19 });
    await tap("Cancel");
    expect(screen.getByRole("dialog")).toBeTruthy();
    await step({ state: "done", taken: 20 }, master("dark", { made_at: T + 60 }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(headline()).toBe("Darks are done");
  });
});

describe("taking flats", () => {
  it("goes from the light to the cover, and takes the darks for the photos as well", async () => {
    const { step, orders } = await begin();
    await tap(/^Flats/);
    expect(headline()).toBe("No flats yet");
    await tap("Take flats");
    await waitFor(() => expect(headline()).toBe("Measuring the light"));
    // Named after the evening they are taken on, wherever the phone is.
    expect(orders()).toEqual(['POST /api/imaging/calibration/flats {"count":20,"label":"2026-12-22"}']);
    await step({ state: "frames", taken: 12 });
    await waitFor(() => expect(line()).toBe("12 of 20 flats. The light is right, so leave it as it is."));
    await step({ state: "needs_darks", taken: 20 });
    await waitFor(() => expect(headline()).toBe("Now cover the telescope"));
    await tap("Take their darks");
    await waitFor(() => expect(line()).toBe("Taking the first of 20 darks for the flats. Keep it covered."));
    await step({
      state: "needs_darks",
      error: "the darks are not dark: one reads 400 against an offset level of 160; cover the telescope",
      not_dark: true,
    });
    await waitFor(() => expect(headline()).toBe("Light is getting in"));
    await tap("Try again");
    await waitFor(() => expect(line()).toMatch(/^Taking the first/));
    await step({ state: "done", darks_taken: 20 }, master("flat", { made_at: T + 90 }));
    await waitFor(() => expect(headline()).toBe("Flats are done"));
    await tap("Take darks too");
    await waitFor(() => expect(line()).toBe("Taking the first of 20 darks. Keep it covered."));
    expect(orders().slice(1)).toEqual([
      'POST /api/imaging/calibration/flats {"darks":true}',
      'POST /api/imaging/calibration/flats {"darks":true}',
      'POST /api/imaging/calibration/darks {"count":20}',
    ]);
  });

  it("keeps saying that they still need their darks, and drops them only when asked twice", async () => {
    const { step, orders } = await begin();
    await tap(/^Flats/);
    await tap("Take flats");
    await step({ state: "needs_darks", taken: 20 });
    await tap("Choose");
    await waitFor(() => expect(away()?.textContent).toBe("The flats need their darks"));
    await press(away()!);
    await tap("Drop these flats");
    expect(orders()).toHaveLength(1);
    // On the laptop somebody has covered it and goes on with them.
    await step({ state: "flat_darks", darks_taken: 0 });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await step({ state: "needs_darks", darks_taken: undefined });
    await tap("Drop these flats");
    await tap("Drop them");
    await waitFor(() => expect(headline()).toBe("No flats yet"));
    expect(orders().at(-1)).toMatch(/^DELETE \/api\/imaging\/calibration\/flat-/);
  });

  it("says each time that their darks came to nothing, and once each time", async () => {
    const waits: CalibrationSet = { ...stopped, id: `flat-${stamp(T - 60)}`, kind: "flat", state: "needs_darks" };
    const { step } = await begin({ set: { ...waits, taken: 20 } });
    for (const _ of ["first", "second"]) {
      await waitFor(() => expect(headline()).toBe("Now cover the telescope"));
      await tap("Take their darks");
      await step({ state: "needs_darks", error: "the camera is not covered" });
      await waitFor(() => expect(headline()).toBe("The telescope isn't covered"));
      await tap("Focus");
      await press(away()!);
    }
  });

  it("has the camera set back for them where it was changed since, also after a reload", async () => {
    const { kept, step } = await begin();
    await tap(/^Flats/);
    await tap("Take flats");
    await step({ state: "needs_darks", taken: 20 });
    await waitFor(() => expect(headline()).toBe("Now cover the telescope"));
    cleanup();
    const { orders } = await begin({
      set: kept.set!,
      edit: (n) => Object.assign(n.imaging["settings"] as Body, { cooler_on: false, gain: 150 }),
    });
    await waitFor(() => expect(headline()).toBe("The camera is set differently now"));
    expect(line()).toBe("The flats were taken at gain 120 and at −10 °C. Their darks have to be, too.");
    await tap("Set it back");
    await waitFor(() => expect(headline()).toBe("Now cover the telescope"));
    expect(orders()).toEqual(['PUT /api/imaging/settings {"gain":120,"cooler_on":true,"set_temp_c":-10}']);
  });

  it("can drop those that have been waiting for hours", async () => {
    const begun = `flat-${stamp(T - 4 * 3600)}`;
    const { orders } = await begin({ set: { ...stopped, id: begun, kind: "flat", state: "needs_darks", taken: 20 } });
    await waitFor(() => expect(headline()).toBe("Now cover the telescope"));
    await tap("Drop these flats");
    await tap("Drop them");
    await waitFor(() => expect(headline()).toBe("No flats yet"));
    expect(orders()).toEqual([`DELETE /api/imaging/calibration/${begun}`]);
  });
});

describe("darks and flats there are", () => {
  it("names both, and removes the one in use for the one before it", async () => {
    const [old, mine] = [master("dark", { made_at: T - 9 * 86_400 }), master("dark")];
    const { orders } = await begin({ masters: [old, mine, master("flat")] });
    await waitFor(() => expect(headline()).toBe("Darks from Sunday"));
    const sides = within(screen.getByRole("group", { name: "Darks or flats" })).getAllByRole("button");
    expect(sides.map((b) => b.textContent)).toEqual(["DarksSunday", "FlatsSunday"]);
    await tap("Remove them");
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("heading").textContent).toBe("Remove these darks?");
    expect(dialog.getByText(/^The photos go back to the ones from /)).toBeTruthy();
    await press(dialog.getByRole("button", { name: "Remove them" }));
    await waitFor(() => expect(headline()).toMatch(/13|December/));
    expect(orders()).toEqual([`DELETE /api/imaging/calibration/${mine.id}`]);
    await tap(/^Flats/);
    await tap("Remove them");
    expect(
      within(screen.getByRole("dialog")).getByText("The photos go without until there are new ones."),
    ).toBeTruthy();
    await tap("Keep them");
    expect(orders()).toHaveLength(1);
  });

  it("removes flats from before the optics changed, which no photo uses", async () => {
    const [older, old] = [
      master("flat", { made_at: T - 9 * 86_400, set_aside: true }),
      master("flat", { set_aside: true }),
    ];
    const { orders } = await begin({ masters: [master("dark"), older, old] });
    await waitFor(() => expect(headline()).toBe("These flats no longer fit"));
    expect(line()).toMatch(/^They are from before the optics changed, so photos go without\./);
    expect(offered()).toEqual(["Remove them", "Take new flats"]);
    await tap("Remove them");
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("The photos go without them already.")).toBeTruthy();
    await press(dialog.getByRole("button", { name: "Remove them" }));
    expect(orders()).toEqual([`DELETE /api/imaging/calibration/${old.id}`]);
  });

  it("asks no more whether to remove those that somebody else has removed", async () => {
    const { kept } = await begin({ masters: [master("dark"), master("flat")] });
    await waitFor(() => expect(headline()).toBe("Darks from Sunday"));
    await tap("Remove them");
    expect(screen.getByRole("dialog")).toBeTruthy();
    kept.masters = [];
    await look();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(headline()).toBe("No darks for 1 s photos");
  });

  it("still knows them while a star is focused on a corner of the sensor", async () => {
    const { at } = await begin({ masters: [master("dark"), master("flat")] });
    await waitFor(() => expect(headline()).toBe("Darks from Sunday"));
    Object.assign(at.now.imaging["settings"] as Body, {
      exposure_ms: 500,
      roi: { x: 412, y: 274, width: 412, height: 274 },
    });
    at.now.imaging["focus"] = {
      unit: "px",
      aid: { state: "running", check: false, since: T, readings: 4, history: [] },
    };
    // By now it has taken a dozen of that corner, and there is no picture of those to be had.
    const frame = at.now.imaging["frame"] as Body & { id: number };
    at.now.imaging["frame"] = { ...frame, id: frame.id + 12, purpose: "focus" };
    await look();
    expect(headline()).toBe("Darks from Sunday");
    expect(line()).toBe("For 1 s photos at gain 120 and −10 °C.");
    expect(screen.queryByText("The camera's last photo")).toBeNull();
  });

  it("still knows them when the focusing was begun on this page", async () => {
    const { at } = await begin({ place: "#focus", masters: [master("dark"), master("flat")] });
    at.answer["POST /api/imaging/focus"] = () => {
      at.now.imaging["focus"] = { unit: "px", aid: { state: "finding", check: false, since: T, readings: 0 } };
      Object.assign(at.now.imaging["settings"] as Body, { exposure_ms: 500 });
      return at.now.imaging;
    };
    await tap("Focus again");
    await waitFor(() => expect(at.told.at(-1)).toMatch(/^POST \/api\/imaging\/focus/));
    await more(/^Camera/, /^Darks and flats/);
    expect(headline()).toBe("Darks from Sunday");
  });

  it("are taken for the length of the last photos, and the camera is set back", async () => {
    const { at, orders } = await begin({
      masters: [master("dark")],
      edit: (n) =>
        void (n.imaging["stack"] = {
          state: "ended",
          id: "2026-12-24T01-10-00Z",
          options: {},
          dropped: {},
          stacked: 40,
          exposure_s: 20,
          started_at: T - 3000,
          ended_at: T - 2900,
        }),
    });
    await waitFor(() =>
      expect(line()).toBe("For 1 s photos at gain 120 and −10 °C. There are none for your last photos, of 1/2 s."),
    );
    await tap("For 1/2 s photos");
    await waitFor(() => expect(headline()).toBe("No darks for 1/2 s photos"));
    await tap("Back to 1 s");
    await waitFor(() => expect(headline()).toBe("Darks from Sunday"));
    expect(orders()).toEqual([
      'PUT /api/imaging/settings {"exposure_ms":500}',
      'PUT /api/imaging/settings {"exposure_ms":1000}',
    ]);
    expect(at.told).toHaveLength(2);

    // The way back is still there on a page that was loaded again.
    await tap("For 1/2 s photos");
    await waitFor(() => expect(headline()).toBe("No darks for 1/2 s photos"));
    cleanup();
    const again = await begin({ edit: (n) => Object.assign(n.imaging["settings"] as Body, { exposure_ms: 500 }) });
    await tap("Back to 1 s");
    await waitFor(() => expect(headline()).toBe("No darks for 1 s photos"));
    expect(offered()).toEqual(["Take darks"]);
    expect(again.orders()).toEqual(['PUT /api/imaging/settings {"exposure_ms":1000}']);
  });

  it("are spoken of where the camera is set, which is out of reach while they are taken", async () => {
    const { step } = await begin({
      masters: [master("dark", { exposure_ms: 8000 })],
      edit: (n) => Object.assign(n.imaging["settings"] as Body, { exposure_ms: 5000 }),
    });
    await press(await screen.findByRole("button", { name: /^Each photo/ }));
    expect(screen.getByText("There are no darks for 5 s photos yet. You have them for 8 s photos.")).toBeTruthy();
    await tap("Longer");
    await waitFor(() => expect(screen.queryByText(/^There are no darks/)).toBeNull());
    await tap("Done");
    // There are some for those, and none of the other kind. That is no reason to go there unasked.
    await waitFor(() => expect(line()).toBe("For 8 s photos at gain 120 and −10 °C."));
    await tap("Take new darks");
    await step({ state: "frames", taken: 1 });
    await more(/^Camera/);
    expect((button(/^Each photo/) as HTMLButtonElement).disabled).toBe(true);
    expect(button(/^Darks and flats/)).toBeTruthy();
  });
});

describe("where darks belong in a night", () => {
  it("are offered at the end of a photograph that went without them, and leave it within reach", async () => {
    const match = { frame: 9, dark: null, flat: null, bad_pixels: null, missing: ["dark", "flat", "bad_pixels"] };
    const { step } = await begin({
      name: "runEnded",
      place: "",
      edit: (n) => {
        (n.imaging["calibration"] as Body)["match"] = match;
        const run = n.imaging["run"] as { ended: Body };
        run.ended["at"] = T - 60;
      },
    });
    await waitFor(() => expect(here()).toBe("Shoot"));
    const title = headline();
    await tap("Take darks");
    expect(here()).toBe("Darks");
    await tap("Take darks");
    await step({ state: "frames", taken: 2 });
    await tap("Shoot");
    expect(headline()).toBe(title);
    await waitFor(() => expect(away()?.textContent).toBe("Taking darks, 2 of 20"));
    expect(offered()).not.toContain("Take darks");
  });

  it("are no picture of the sky, wherever else the camera's last photo is shown", async () => {
    const { at, step } = await begin();
    await tap("Focus");
    expect(screen.getByText("The camera's last photo")).toBeTruthy();
    await more(/^Camera/, /^Darks and flats/);
    await tap("Take darks");
    const frame = at.now.imaging["frame"] as Body & { id: number };
    at.now.imaging["frame"] = {
      ...frame,
      id: frame.id + 21,
      purpose: "dark",
      preview: "/api/imaging/frames/103/preview.jpg",
    };
    await step({ state: "done", taken: 20 }, master("dark", { made_at: T + 60 }));
    await waitFor(() => expect(headline()).toBe("Darks are done"));
    expect(screen.getByText("The camera's last photo")).toBeTruthy();
    await tap("Focus");
    expect(headline()).toBe("In focus");
    expect(screen.queryByText("The camera's last photo")).toBeNull();
  });

  it("take the place of the star that was focused before them", async () => {
    const { at, step } = await begin({ name: "star", place: "" });
    await waitFor(() => expect(screen.getByText("One star, close up, live")).toBeTruthy());
    const { aid } = at.now.imaging["focus"] as { aid: Body };
    const frame = at.now.imaging["frame"] as Body & { id: number };
    Object.assign(aid, { state: "ended", field: { state: "done" }, star: undefined });
    at.now.imaging["frame"] = { ...frame, id: frame.id + 1 };
    await look();
    await waitFor(() => expect(screen.getByText("One star, close up")).toBeTruthy());
    at.now.imaging["frame"] = { ...frame, id: frame.id + 22, purpose: "dark", preview: "/api/imaging/frames/27/p" };
    await step({ ...stopped, id: `dark-${stamp(T)}`, state: "done", taken: 20 });
    await waitFor(() => expect(screen.queryByText("One star, close up")).toBeNull());
  });

  it("say nothing of themselves while a photograph is under way", async () => {
    const set: CalibrationSet = { ...stopped, id: `flat-${stamp(T - 600)}`, kind: "flat", state: "needs_darks" };
    const { at } = await begin({ name: "runStacking", place: "", set });
    await waitFor(() => expect(here()).toBe("Shoot"));
    expect(away()).toBeNull();
    // Whoever looks at them all the same is not sent to cover the telescope.
    await more(/^Camera/, /^Darks and flats/);
    expect(headline()).toBe("The flats need their darks");
    expect(offered()).toEqual([]);
    expect(screen.queryByRole("button", { name: /^Each photo/ })).toBeNull();
    await press(away()!);
    expect(here()).toBe("Shoot");
    at.now.imaging["run"] = null;
    at.now.imaging["stack"] = undefined;
    await look();
    await waitFor(() => expect(headline()).toBe("Now cover the telescope"));
  });

  it("are named before a photograph that has ended, and lead back to it", async () => {
    const edit = (n: Recorded) => {
      const run = n.imaging["run"] as { ended: Body };
      run.ended["at"] = T - 90;
    };
    const set: CalibrationSet = { ...stopped, id: `dark-${stamp(T - 60)}`, state: "frames", taken: 4 };
    const { step } = await begin({ name: "runEnded", place: "#focus", set, edit });
    await waitFor(() => expect(away()?.textContent).toBe("Taking darks, 4 of 20"));
    await press(away()!);
    // Here it is the photograph that has not been looked at yet.
    await waitFor(() => expect(away()?.textContent).toMatch(/M42/));
    await press(away()!);
    expect(here()).toBe("Shoot");
    await step({ state: "failed", error: "the camera did not answer" });
    await waitFor(() => expect(away()?.textContent).toBe("The darks came to nothing"));
  });

  it("are asked about before a photograph is begun", async () => {
    // M42 has to be up, wherever these tests run.
    const { time } = night("runEnded").session;
    const set: CalibrationSet = { ...stopped, id: `dark-${stamp(time - 60)}`, state: "frames", taken: 1 };
    const edit = (n: Recorded) => {
      n.session.time = time;
      const focus = { unit: "px", record: { tonight: { value: 3, at: time } } };
      Object.assign(n.imaging, { run: null, stack: undefined, focus });
      (n.setup as { steps: Body[] }).steps.find((step) => step["id"] === "imaging_focus")!["state"] = "done";
    };
    const { orders } = await begin({ name: "runEnded", place: "#choose/M42", set, edit });
    await press(await screen.findByRole("button", { name: "Photograph M42" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("heading").textContent).toBe("Stop taking darks?");
    expect(dialog.getByText("The one so far is lost.")).toBeTruthy();
    expect(orders()).toEqual([]);
  });

  it("have no place on an eyepiece night", async () => {
    await begin({ edit: (n) => void Object.assign(n.session, { session_kind: "visual" }) });
    await waitFor(() => expect(here()).not.toBe("Darks"));
    await more();
    expect(screen.queryByRole("button", { name: /^Camera/ })).toBeNull();
  });
});
