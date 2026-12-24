// How each photo is taken: the small sheet for it, what is said there, and the length that this phone keeps for a console
// that forgets it.
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  button,
  fresh,
  headline,
  later,
  night,
  open,
  passes,
  press,
  tap,
  type Body,
  type Name,
  type Recorded,
} from "./page";

fresh();
beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  localStorage.clear();
});
// A sheet that was still open takes its step back in the browser, and the next test begins with an address of its own.
afterEach(async () => {
  cleanup();
  await later(30);
});

/** 8:55 PM on a December evening in the middle of the United States, when M42 is up till four. */
const T = Date.UTC(2026, 11, 23, 1, 35) / 1000;
/** A night that is ready to photograph M42, with a console that keeps what the camera is set to. */
async function begin(name: Name, settings: Body = {}, edit: (n: Recorded) => void = () => {}, place = "#choose/M42") {
  history.replaceState(null, "", `/${place}`);
  const at = await open(
    night(name, (n) => {
      if (name === "focused" || name === "nextNight") {
        n.session.time = T;
        n.session["site"] = { lat_deg: 35, lon_deg: -75 };
        n.imaging["focus"] = { unit: "px", record: { tonight: { value: 3, at: T } } };
        for (const step of (n.setup as { steps: Body[] }).steps)
          if (["equipment", "first_solve", "imaging_focus"].includes(String(step["id"]))) step["state"] = "done";
      }
      Object.assign(n.imaging["settings"] as Body, settings);
      edit(n);
    }),
  );
  at.answer["PUT /api/imaging/settings"] = () => {
    Object.assign(at.now.imaging["settings"] as Body, JSON.parse(/\{.*/.exec(at.told.at(-1)!)![0]));
    return at.now.imaging;
  };
  return at;
}
const row = () => button(/^Each photo/);
const sheet = () => within(screen.getByRole("dialog", { name: "Each photo" }));
const said = () => sheet().queryByText(/\.$/)?.textContent?.replaceAll("\u00a0", " ");
const type = async (name: string, words: string) => {
  const field = screen.getByRole("textbox", { name });
  await act(async () => void fireEvent.change(field, { target: { value: words } }));
  await act(async () => void fireEvent.blur(field));
};
const orders = (at: { told: string[] }) => at.told.filter((t) => !t.startsWith("PUT /api/session"));

describe("the sheet for each photo", () => {
  it("has the length, the gain and the cooling, and leaves the picture over it as it is", async () => {
    await begin("focused", { exposure_ms: 5000, cooler_on: true, set_temp_c: -10 });
    expect(row().textContent).toBe("Each photo5 s, gain 120, −10 °C");
    await press(row());
    expect(sheet().queryByRole("heading")).toBeNull();
    const names = sheet()
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label") ?? b.textContent);
    expect(names).toEqual([
      "Shorter",
      "Seconds for each photo: 5 s. Type another",
      "Longer",
      "Less gain",
      "Gain: 120. Type another",
      "More gain",
      "Off",
      "Degrees below zero: −10 °C. Type another",
      "Done",
    ]);
    // What a length is worth shows in the picture alone, so that is not made dark.
    expect(document.querySelector<HTMLElement>(".veil")!.dataset["clear"]).toBeDefined();
    // And a press on it is as good as Done, like on any other sheet.
    await press(document.querySelector<HTMLElement>(".veil")!);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("goes down to half a second, and takes a part of a second as photographers write it", async () => {
    const at = await begin("focused");
    await press(row());
    await tap("Shorter");
    await waitFor(() => expect(button(/^Seconds for each photo: 1\/2 s/)).toBeTruthy());
    expect(button("Shorter")).toHaveProperty("disabled", true);
    await tap(/^Seconds for each photo/);
    await type("Seconds for each photo", "1/10");
    await waitFor(() => expect(row().textContent).toContain("1/10 s"));
    expect(orders(at)).toEqual([
      'PUT /api/imaging/settings {"exposure_ms":500}',
      'PUT /api/imaging/settings {"exposure_ms":100}',
    ]);
  });

  it("shows at once what is asked of it in the middle of a photo, and tells the camera all of it together", async () => {
    const at = await begin("focused", { exposure_ms: 5000 });
    const { now } = at.now.session as { now?: number };
    const frame = { id: 5, purpose: "frame", exposure_ms: 60_000, requested_at: now ?? T, width: 1236, height: 822 };
    await passes(at, 1, (n) => (n.imaging["frame"] = { ...frame, state: "exposing" }));
    await press(row());
    await tap("Longer");
    await waitFor(() => expect(button(/^Seconds for each photo: 8\ss/)).toBeTruthy());
    await tap("Longer");
    await tap("More gain");
    await waitFor(() => expect(button(/^Seconds for each photo: 10\ss/)).toBeTruthy());
    expect(button(/^Gain: 1[3-9]0/)).toBeTruthy();
    await waitFor(() => expect(said()).toBe("Waiting for the last photo."));
    expect(orders(at)).toEqual([]);
    await passes(at, 1, (n) => (n.imaging["frame"] = { ...frame, state: "saved" }));
    await waitFor(() => expect(orders(at)).toHaveLength(1));
    const told = JSON.parse(orders(at)[0]!.replace("PUT /api/imaging/settings ", "")) as Body;
    expect(told).toMatchObject({ exposure_ms: 10_000 });
    expect(Object.keys(told).sort()).toEqual(["exposure_ms", "gain"]);
    await waitFor(() => expect(said()).not.toBe("Waiting for the last photo."));
    expect(row().textContent).toMatch(/^Each photo10\ss/);
  });

  it("takes a temperature without its minus, and with it too", async () => {
    const at = await begin("focused", { exposure_ms: 5000 });
    await press(row());
    // Off, a tap on it only switches it on.
    await press(sheet().getByRole("button", { name: "−10 °C" }));
    await waitFor(() => expect(orders(at)).toEqual(['PUT /api/imaging/settings {"cooler_on":true,"set_temp_c":-10}']));
    await tap(/^Degrees below zero/);
    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("10");
    await type("Degrees below zero", "15");
    await waitFor(() => expect(row().textContent).toBe("Each photo5 s, gain 120, −15 °C"));
    await tap(/^Degrees below zero/);
    await type("Degrees below zero", "-12 °C");
    await waitFor(() =>
      expect(orders(at).at(-1)).toBe('PUT /api/imaging/settings {"cooler_on":true,"set_temp_c":-12}'),
    );
  });

  it("says that the sky allows no such length, until it is one step shorter", async () => {
    const would = (n: Recorded, s: number) => void ((n.imaging["steering"] as Body)["would_take_s"] = s);
    const at = await begin("runEnded", { exposure_ms: 12_500 }, (n) => would(n, 12.5));
    const put = at.answer["PUT /api/imaging/settings"]!;
    at.answer["PUT /api/imaging/settings"] = () => {
      const { exposure_ms } = JSON.parse(/\{.*/.exec(at.told.at(-1)!)![0]) as { exposure_ms: number };
      // Fourteen seconds fit there, and the console halves whatever does not.
      would(at.now, exposure_ms > 14_000 ? exposure_ms / 2000 : exposure_ms / 1000);
      return put();
    };
    await press(row());
    expect(said()).toBeUndefined();
    await tap("Longer");
    await waitFor(() => expect(said()).toBe("Too long here: it takes 7.5 s each."));
    await tap("Shorter");
    await waitFor(() => expect(said()).toBeUndefined());
  });

  it("shows plain words while a photograph has the camera, and how long that goes on", async () => {
    await begin("runStacking", { exposure_ms: 8000 });
    await press(row());
    expect(sheet().getByText("8 s")).toBeTruthy();
    expect(sheet().getByText("Off")).toBeTruthy();
    expect(
      sheet()
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Done"]);
    expect(said()).toMatch(/^They stay like this until M42 is done at \d+:\d\d\s[AP]M\.$/);
  });
});

describe("a console that was switched off since the last photograph", () => {
  /** This phone has seen that one, last night. */
  const lastNight = async () => {
    await begin("runStacking", { exposure_ms: 12_500, gain: 200 }, () => {}, "");
    await waitFor(() => expect(headline()).toMatch(/ left$/));
    cleanup();
  };

  it("is told how each photo was taken, before it takes the first", async () => {
    await lastNight();
    const at = await begin("nextNight");
    await waitFor(() => expect(row().textContent).toBe("Each photo12.5 s, gain 200, not cooled"));
    await tap("Photograph M42");
    await waitFor(() => expect(orders(at)).toHaveLength(2));
    expect(orders(at)[0]).toBe('PUT /api/imaging/settings {"exposure_ms":12500,"gain":200}');
    expect(orders(at)[1]).toMatch(/^POST \/api\/imaging\/run /);
  });

  it("is not asked for the photograph when it does not take that", async () => {
    await lastNight();
    const at = await begin("nextNight");
    await waitFor(() => expect(row().textContent).toContain("12.5 s"));
    at.refuse.push(["/api/imaging/settings", 503, "the camera did not answer"]);
    await tap("Photograph M42");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("The camera did not answer."));
    expect(orders(at)).toHaveLength(1);
  });

  it("is told all of it with the first thing that is set here, and one second is an answer too", async () => {
    await lastNight();
    const at = await begin("nextNight");
    await waitFor(() => expect(row().textContent).toContain("12.5 s"));
    await press(row());
    await tap("Less gain");
    await waitFor(() => expect(orders(at)).toEqual(['PUT /api/imaging/settings {"exposure_ms":12500,"gain":190}']));
    await tap(/^Seconds for each photo/);
    await type("Seconds for each photo", "1");
    await waitFor(() => expect(row().textContent).toBe("Each photo1 s, gain 190, not cooled"));
    await tap("Done");
    await tap("Photograph M42");
    await waitFor(() => expect(orders(at).at(-1)).toMatch(/^POST \/api\/imaging\/run /));
    expect(orders(at)).toHaveLength(3);
  });
});
