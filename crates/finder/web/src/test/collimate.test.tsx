// The collimation check on the whole page: its row on Start, what is said while it runs and afterwards, and the ways in
// and out of it. The console's half is a stand-in here.
import { act, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CollimationRun, ImagingCollimation } from "../api";
import { amount } from "../collimate";
import { button, fresh, headline, night, open, press, tap, type Body, type Recorded } from "./page";

fresh();
beforeEach(() => vi.stubGlobal("scrollTo", () => {}));

const T = new Date(2026, 11, 31, 16, 0).getTime() / 1000;

const running = (more: Partial<CollimationRun> = {}): CollimationRun => ({
  state: "running",
  since: T,
  exposure_ms: 100,
  photos: 7,
  frame_id: 41,
  reading: "settled",
  side: "both",
  star: { x_mm: 0.4, y_mm: -0.2, across_mm: 0.72 },
  axis: { x_mm: 1.3, y_mm: -0.9 },
  off_mm: 1.6,
  good: false,
  good_within_mm: 1,
  advice: { do: "turn" },
  ...more,
});
const ended = (more: Partial<CollimationRun> = {}) =>
  running({ state: "ended", ended_reason: "stopped", advice: undefined, ...more });

interface Begin {
  check?: ImagingCollimation | null;
  place?: string;
  begun?: boolean;
  edit?: (n: Recorded) => void;
}

/** The page on a focused camera night, with a console that offers the check. `check: null`: it offers none. */
async function begin({ check = { state: "idle" }, place = "#collimate", begun = true, edit }: Begin = {}) {
  history.replaceState(null, "", `/${place}`);
  const first = night("focused", (n) => {
    n.session.time = T;
    n.imaging["run"] = null;
    n.imaging["focus"] = { unit: "px", record: { tonight: { value: 3, at: T } } };
    for (const step of (n.setup as { steps: Body[] }).steps)
      if (["equipment", "first_solve", "imaging_focus"].includes(String(step["id"]))) step["state"] = "done";
    if (check != null) n.imaging["collimation"] = check;
    edit?.(n);
  });
  const at = await open(first, { begun });
  const set = (to: ImagingCollimation) => void (at.now.imaging["collimation"] = to);
  Object.assign(at.answer, {
    "POST /api/imaging/collimation": () => {
      set(running({ reading: "starting", side: "first", axis: undefined, off_mm: undefined, advice: undefined }));
      return at.now.imaging;
    },
    "DELETE /api/imaging/collimation": () => {
      set(ended());
      return at.now.imaging;
    },
    "POST /api/imaging/abort": () => at.now.imaging,
  });
  await waitFor(() => expect(headline()).not.toBe(""));
  /** The console says something new, and the page asks at once. */
  const says = async (to: ImagingCollimation) => {
    set(to);
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  };
  return { at, says, orders: () => at.told.filter((t) => /collimation|kind|track/.test(t)) };
}

const line = () => document.querySelector("header.say p")?.textContent ?? "";
const here = () => document.querySelector(".steps [data-here]")?.textContent;
const offered = () => [...document.querySelectorAll(".act button, .others button")].map((b) => b.textContent);
const row = () => screen.queryByRole("button", { name: /^Collimation/ });
const dot = () => document.querySelector<SVGCircleElement>('[data-mark="axis"]');

describe("the row on Start", () => {
  it("is there for a check that the console offers, and says Optional", async () => {
    await begin({ place: "#start" });
    await waitFor(() => expect(row()?.textContent).toBe("Collimation Optional"));
    await press(row()!);
    await waitFor(() => expect(headline()).toBe("Collimate the main mirror"));
    expect(location.hash).toBe("#collimate");
  });

  it("is not there without it, and #collimate shows what the night shows", async () => {
    await begin({ check: null, place: "#start" });
    await waitFor(() => expect(screen.getByRole("group", { name: "What is in the focuser" })).toBeTruthy());
    expect(row()).toBeNull();
  });

  it("is not there with an eyepiece", async () => {
    await begin({ place: "#start", edit: (n) => void (n.session["session_kind"] = "visual") });
    await waitFor(() => expect(headline()).not.toBe(""));
    expect(row()).toBeNull();
  });

  it.each<[Partial<CollimationRun>, string]>([
    [{}, "1.6 mm off"],
    [{ off_mm: 0.55, good: true }, "Good"],
    [{ since: T - 13 * 3600 }, "Optional"],
    [{ off_mm: undefined, good: undefined }, "Optional"],
  ])("says what tonight's check came to: %o", async (more, words) => {
    await begin({ check: ended(more), place: "#start" });
    await waitFor(() => expect(row()?.textContent).toBe(`Collimation ${words}`));
  });

  it("leaves #collimate to the night where there is no check", async () => {
    await begin({ check: null });
    await waitFor(() => expect(headline()).not.toBe(""));
    expect(headline()).not.toBe("Collimate the main mirror");
    expect(screen.queryByRole("button", { name: "Start checking" })).toBeNull();
  });
});

describe("before it runs, and starting and ending it", () => {
  it("says what to do by hand, starts, stops, and starts again", async () => {
    const { says, orders } = await begin();
    await waitFor(() => expect(headline()).toBe("Collimate the main mirror"));
    expect(line()).toBe("Set the secondary with the laser first. Then point at the artificial star by hand.");
    expect(screen.getByText("Put the star about 100 m away, level with the telescope if you can.")).toBeTruthy();
    expect(screen.getByText(/^Turn the focuser until the star is a wide ring/).textContent).toBe(
      "Turn the focuser until the star is a wide ring, on either side of sharp. You may need an extension tube.",
    );
    expect(here()).toBe("Start");

    await tap("Start checking");
    await waitFor(() => expect(headline()).toBe("Looking for the star"));
    expect(line()).toBe("The first photos are on their way.");
    expect(offered()).toEqual(["Done"]);
    expect(screen.queryByText(/^Put the star/)).toBeNull();

    await says(running());
    await waitFor(() => expect(headline()).toBe("1.6 mm off"));
    await tap("Done");
    await waitFor(() => expect(offered()).toEqual(["Check again", "Go to focus"]));
    expect(headline()).toBe("1.6 mm off");
    expect(line()).toBe("Take the extension tube out if you used one, then focus on the sky.");

    await tap("Check again");
    await waitFor(() => expect(headline()).toBe("Looking for the star"));
    expect(orders()).toEqual([
      "POST /api/imaging/collimation",
      "DELETE /api/imaging/collimation",
      "POST /api/imaging/collimation",
    ]);
  });

  it("goes on to focus, and says when it was good", async () => {
    await begin({ check: ended({ off_mm: 0.6, good: true }) });
    await waitFor(() => expect(headline()).toBe("Good, 0.6 mm off"));
    await tap("Go to focus");
    await waitFor(() => expect(here()).toBe("Focus"));
  });

  it("says why a check failed, in the page's words", async () => {
    await begin({
      check: ended({ ended_reason: "failed", error: "the imaging camera is not answering", restore_error: "no" }),
    });
    await waitFor(() => expect(headline()).toBe("The check came to nothing"));
    expect(line()).toBe(
      "The camera is silent. Check its USB cable and its 12 V. The camera's settings could not be put back.",
    );
    expect(offered()).toEqual(["Start checking"]);
  });
});

describe("while it runs", () => {
  const none = { advice: undefined, axis: undefined, off_mm: undefined, side: "first" as const };
  it.each<[Partial<CollimationRun>, string, string]>([
    [{ ...none, reading: "starting" }, "Looking for the star", "The first photos are on their way."],
    [
      { ...none, reading: "no_star" },
      "No star in the picture",
      "Point the telescope at it by hand. The finder camera can help.",
    ],
    [{ ...none, reading: "too_small" }, "Turn the focuser further", "The star has to be a wide ring, not a point."],
    [
      { ...none, reading: "too_small", side: "other" },
      "Keep turning the same way",
      "Until the star is a wide ring again.",
    ],
    [{ ...none, reading: "too_large" }, "Turn the focuser back a little", "The ring is too wide to read."],
    [{ ...none, reading: "edge" }, "Bring the star to the middle", "It is at the edge of the picture."],
    [{ ...none, reading: "too_bright" }, "The star is too bright", "The next photos are shorter."],
    [{ ...none, reading: "unclear" }, "The ring isn't clear", "Look for dew, or for something in the way."],
    [{ ...none, reading: "settling" }, "Hands off for a moment", "Waiting for the star to stand still."],
    [{ ...none, reading: "moving" }, "The star is moving", "Wait for the wind to drop. A real star needs tracking."],
    [
      { ...none, advice: { do: "through" } },
      "Now the other side of sharp",
      "Turn the focuser slowly through the sharp point, and on the same way until the ring is as wide again. Leave the knobs.",
    ],
    [{ advice: { do: "centre" } }, "1.6 mm off", "Bring the star back to the middle by hand."],
    [
      { advice: { do: "uneven" } },
      "1.6 mm off, but not sure",
      "Turn the focuser through the sharp point once more, and read both sides again.",
    ],
    [
      { advice: { do: "lock" }, off_mm: 0.6, good: true },
      "Good, 0.6 mm off",
      "Tighten the locks and see that it stays good.",
    ],
    [{ advice: { do: "turn" } }, "1.6 mm off", "Turn any one knob of the main mirror a little."],
    [{ advice: { do: "other" } }, "1.6 mm off", "That knob has done its part. Now turn another one a little."],
    [{ advice: { do: "on", times: 1.4 } }, "1.6 mm off", "That was the right way. Same knob, on by about as much."],
    [
      { advice: { do: "back", times: 0.5 } },
      "1.6 mm off",
      "That was too far, or the wrong way. Same knob, back by half as much.",
    ],
  ])("says of %o", async (more, title, words) => {
    await begin({ check: running(more) });
    await waitFor(() => expect(headline()).toBe(title));
    expect(line()).toBe(words);
    expect(offered()).toEqual(["Done"]);
  });

  it("offers to turn tracking off for a star that moves", async () => {
    const { orders } = await begin({
      check: running({ ...none, reading: "moving" }),
      edit: (n) => void (n.session["track"] = { wanted: true, state: "tracking" }),
    });
    await waitFor(() => expect(line()).toBe("An artificial star stands still, so turn tracking off."));
    await tap("Turn tracking off");
    await waitFor(() => expect(orders()).toEqual(['POST /api/track {"on":false}']));
  });

  it("says how much of the last turn", () => {
    expect([0.2, 0.5, 1, 2, 3, 4].map(amount)).toEqual([
      "a little.",
      "half as much.",
      "about as much.",
      "about twice as much.",
      "about three times as much.",
      "a good deal more.",
    ]);
  });

  it("shows the photo with the middle and the axis, a dot outside it at its edge", async () => {
    const { says } = await begin({ check: running({ axis: { x_mm: 0, y_mm: 0 } }) });
    await waitFor(() => expect(dot()).not.toBeNull());
    const middle = document.querySelector('[data-mark="middle"]')!;
    const at = (c: Element) => [Number(c.getAttribute("cx")), Number(c.getAttribute("cy"))];
    expect(at(dot()!)).toEqual(at(middle));
    expect(Number(middle.getAttribute("r"))).toBeGreaterThan(0);

    await says(running({ axis: { x_mm: 100, y_mm: -100 } }));
    await waitFor(() => expect(at(dot()!)).not.toEqual(at(middle)));
    const far = at(dot()!);
    await says(running({ axis: { x_mm: 1000, y_mm: -1000 } }));
    await act(async () => {});
    expect(at(dot()!)).toEqual(far);
  });

  it("is what every phone shows, also one that has not begun the night", async () => {
    await begin({ check: running(), place: "", begun: false });
    await waitFor(() => expect(headline()).toBe("1.6 mm off"));
    expect(here()).toBe("Start");
  });

  it("asks before the eyepiece takes the camera's place, and ends the check first", async () => {
    const { at, orders } = await begin({ check: running(), place: "#start" });
    await waitFor(() => expect(button("Eyepiece")).toBeTruthy());
    await tap("Eyepiece");
    const asked = await screen.findByRole("dialog");
    expect(within(asked).getByText("Stop the collimation check?")).toBeTruthy();
    expect(within(asked).getByRole("button", { name: "Keep going" })).toBeTruthy();
    at.answer["PUT /api/setup/kind"] = () => ({ setup: at.now.setup });
    await press(within(asked).getByRole("button", { name: /^Switch to the eyepiece/ }));
    await waitFor(() => expect(orders()[0]).toBe("DELETE /api/imaging/collimation"));
    await waitFor(() => expect(orders()[1]).toMatch(/kind/));
  });

  it("is left by the back button to where one came from", async () => {
    await begin({ place: "#start" });
    await waitFor(() => expect(row()).not.toBeNull());
    await press(row()!);
    await waitFor(() => expect(headline()).toBe("Collimate the main mirror"));
    await act(async () => history.back());
    await waitFor(() => expect(location.hash).toBe("#start"));
    await waitFor(() => expect(row()).not.toBeNull());
  });

  it("puts the refusal of another into the page's words", async () => {
    const { sentence } = await import("../words");
    expect(sentence("the imaging camera is held by the collimation check")).toBe(
      "The collimation check has the camera. End that first.",
    );
  });
});
