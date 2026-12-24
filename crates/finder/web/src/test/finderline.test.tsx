// Lining up the finder with its screws: what is ended for it, what is said while they are turned, and who has the camera.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ImagingAlign, ImagingAlignCentre, LiveReport } from "../api";
import { button, fresh, headline, later, night, open, tap, type Body, type Name, type Recorded } from "./page";

fresh();

const RELATION = { field: { width_arcsec: 2700, height_arcsec: 1800 }, angle_deg: 17 };
/** So many of the finder's pixels to the right of its middle and so many below it, where 121 of them are a degree. */
const looks = (right: number, down: number): ImagingAlignCentre => ({
  x: 728 + right,
  y: 544 + down,
  finder_width: 1456,
  finder_height: 1088,
  right_deg: right / 121,
  up_deg: -down / 121,
  separation_deg: Math.hypot(right, down) / 121,
  on_frame: Math.abs(right) < 728 && Math.abs(down) < 544,
  middle: Math.abs(right) <= 364 && Math.abs(down) <= 272,
});

type At = Awaited<ReturnType<typeof open>>;
const align = (at: At) => at.now.imaging["align"] as ImagingAlign | undefined;
const begun = (n: Recorded, elsewhere = 40): ImagingAlign => ({
  state: "running",
  since: n.session.time - elsewhere,
  exposure_ms: 500,
  frames: 0,
});
/** One more photo is through, and this is what came of it. */
const photo = (at: At, last: Partial<NonNullable<ImagingAlign["last"]>>) =>
  Object.assign(align(at)!, {
    frames: 9,
    last: { frame_id: 9, at: at.now.session.time, outcome: "measured", done: false, ...last },
  });

/** A camera night with the photos of half a minute that somebody set, and a console that lines up the finder. */
async function evening(edit: (n: Recorded) => void = () => {}, name: Name = "focused"): Promise<At> {
  const first = night(name, (n) => {
    n.imaging["relation"] = RELATION;
    n.imaging["settings"] = { ...(n.imaging["settings"] as Body), exposure_ms: 30_000 };
    edit(n);
  });
  const set = (ms: number) => Object.assign(at.now.imaging["settings"] as Body, { exposure_ms: ms });
  const at: At = await open(first, {
    answer: {
      "POST /api/track": () => {
        at.now.session["track"] = { wanted: false, state: "off" };
        return at.now.session;
      },
      "POST /api/imaging/align": () => {
        at.now.imaging["align"] = begun(at.now, 0);
        set(500);
        return at.now.imaging;
      },
      "DELETE /api/imaging/align": () => {
        Object.assign(align(at)!, { state: "ended", ended: "stopped" });
        set(30_000);
        return at.now.imaging;
      },
      "DELETE /api/imaging/run": () => {
        Object.assign(at.now.imaging["run"] as Body, { state: "ended", ended: { reason: "stopped", at: 0 } });
        return at.now.imaging;
      },
    },
  });
  return at;
}
const following = (n: Recorded) => (n.session["track"] = { wanted: true, state: "tracking" });
const running = (n: Recorded) =>
  (n.imaging["align"] = {
    ...begun(n),
    last: { frame_id: 9, at: n.session.time, outcome: "measured", centre: looks(300, 0), done: false },
  });

/** The row in the finder camera's sheet does just this. */
const lineUp = () => act(async () => void (await (await import("../actions")).lineUpFinder()));
const heard = async () => {
  await act(async () => (await import("../console")).refresh());
  await later(50);
};
const back = () =>
  act(async () => {
    const there = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
    history.back();
    await there;
  });
const sheet = () => screen.queryByRole("dialog", { name: "Line up the finder" });
const title = () => within(sheet()!).getByRole("heading").textContent;
const orders = (at: At) => at.told.filter((t) => !t.includes("/api/setup"));
const [BEGIN, END] = ["POST /api/imaging/align", "DELETE /api/imaging/align"];

describe("turning the finder's screws", () => {
  it("ends the following first, counts down until the two meet, and gives the camera back at Done", async () => {
    const at = await evening(following);
    await lineUp();
    expect(orders(at)).toEqual(['POST /api/track {"on":false}', BEGIN]);
    expect(title()).toBe("Finding where the camera looks");
    // Without being asked: whoever turns the screws looks at the page every second.
    photo(at, { centre: looks(-968, 0) });
    await waitFor(() => expect(title()).toBe("7.6° apart"), { timeout: 2000 });
    photo(at, { centre: looks(-121, 0) });
    await waitFor(() => expect(title()).toBe("0.6° apart"), { timeout: 2000 });
    expect(within(sheet()!).getByText("Turn its screws until the two meet.")).toBeTruthy();
    photo(at, { centre: looks(8, 4), done: true });
    await waitFor(() => expect(title()).toBe("They meet"), { timeout: 2000 });
    await tap("Done");
    expect(sheet()).toBeNull();
    expect(orders(at).slice(2)).toEqual([END]);
  });

  it("asks before it ends a photograph, and then ends that first", async () => {
    const at = await evening(() => {}, "runStacking");
    await lineUp();
    expect(sheet()).toBeNull();
    expect(orders(at)).toEqual([]);
    await tap("Line up the finder");
    await waitFor(() => expect(sheet()).toBeTruthy());
    expect(orders(at)).toEqual(["DELETE /api/imaging/run", 'POST /api/track {"on":false}', BEGIN]);
  });

  it("says in its own words why it can't begin, and doesn't open", async () => {
    const at = await evening();
    at.refuse.push(["/api/imaging/align", 409, "the finder camera has no live solve"]);
    await lineUp();
    expect(screen.getByRole("alert").textContent).toMatch(/^The finder can't match the stars just now/);
    expect(sheet()).toBeNull();
  });

  it("follows on where it can't begin, for it was let go of for that", async () => {
    const at = await evening((n) => {
      n.session["track"] = { wanted: true, state: "tracking", target: n.session["target"] };
    });
    at.answer["POST /api/track"] = () => {
      const on = /"on":true/.test(at.told.at(-1)!);
      return Object.assign(at.now.session, { track: { ...(at.now.session["track"] as Body), wanted: on } });
    };
    at.refuse.push(["/api/imaging/align", 409, "the imaging camera's field height is unknown: start the console"]);
    await lineUp();
    expect(screen.getByRole("alert").textContent).toMatch(/^The camera has to match the stars once before this/);
    expect(orders(at)).toEqual(['POST /api/track {"on":false}', BEGIN, 'POST /api/track {"on":true}']);
  });

  it("shows the one that somebody else began a moment before", async () => {
    const at = await evening();
    at.refuse.push(["/api/imaging/align", 409, "the finder alignment is already running"]);
    running(at.now);
    await lineUp();
    expect(title()).toBe("2.1° apart");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("stays when the picture is touched, and when Done doesn't get through", async () => {
    const at = await evening();
    await lineUp();
    await act(async () => void fireEvent.click(document.querySelector(".veil")!));
    expect(sheet()).toBeTruthy();
    at.refuse.push(["/api/imaging/align", 503, "the scope node is not connected"]);
    await tap("Done");
    expect(sheet()).toBeTruthy();
    expect(align(at)!.state).toBe("running");
    await tap("Done");
    expect(sheet()).toBeNull();
    expect(align(at)!.state).toBe("ended");
  });

  it("is not in the way while the telescope is out of reach, and has the camera until it is stopped", async () => {
    const at = await evening();
    await lineUp();
    at.down = true;
    await waitFor(() => expect(title()).toBe("Can't reach the telescope"), { timeout: 20_000 });
    await tap("Done");
    expect(sheet()).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    at.down = false;
    await waitFor(() => expect(button("Choose M42")).toBeTruthy(), { timeout: 5000 });
    await tap("Choose M42");
    expect(headline()).toBe("The camera is busy");
    await tap("Stop that");
    expect(align(at)!.state).toBe("ended");
  });

  it("goes on when it had ended by itself, or is done with", async () => {
    const at = await evening();
    await lineUp();
    const over = { state: "ended", ended: "failed", error: "Track is on; turn it off while the finder camera's …" };
    Object.assign(align(at)!, over);
    following(at.now);
    await heard();
    expect(title()).toBe("It has stopped");
    await tap("Go on lining up");
    expect(title()).toBe("Finding where the camera looks");
    expect(orders(at)).toEqual([BEGIN, 'POST /api/track {"on":false}', BEGIN]);
    // It is the same sheet, and not a second one over the first.
    expect((await import("../ui")).getUi().over).toEqual(["finderline"]);
    Object.assign(align(at)!, over);
    await heard();
    await tap("Done");
    expect(sheet()).toBeNull();
    expect(orders(at)).toHaveLength(3);
  });

  it("says what it waits for while somebody else has sent the telescope off", async () => {
    const at = await evening();
    await lineUp();
    const mount = at.now.session.mount as { moving: boolean };
    Object.assign(align(at)!, { state: "ended", ended: "failed", error: "Track is on; turn it off while …" });
    at.now.session["track"] = { wanted: true, state: "armed" };
    mount.moving = true;
    await heard();
    await tap("Go on lining up");
    await waitFor(() => expect(sheet()!.textContent).toContain("It starts as soon as the telescope stands still."));
    expect(orders(at)).toEqual([BEGIN]);
    mount.moving = false;
    await waitFor(() => expect(title()).toBe("Finding where the camera looks"));
    expect(orders(at)).toEqual([BEGIN, 'POST /api/track {"on":false}', BEGIN]);
  });

  it("goes when somebody puts the eyepiece in", async () => {
    const at = await evening();
    await lineUp();
    Object.assign(at.now.session, { session_kind: "visual" });
    await heard();
    expect(sheet()).toBeNull();
  });

  it("ends with the phone's own back as well, but not where somebody else began it", async () => {
    const mine = await evening();
    await lineUp();
    await back();
    await waitFor(() => expect(orders(mine)).toEqual([BEGIN, END]));
    expect(sheet()).toBeNull();

    running(mine.now);
    await heard();
    await lineUp();
    expect(title()).toBe("2.1° apart");
    await back();
    expect(sheet()).toBeNull();
    await later(100);
    expect(orders(mine)).toEqual([BEGIN, END]);
    // It is on show again wherever the row is, and Done ends it, whoever it was.
    await lineUp();
    await tap("Done");
    expect(orders(mine)).toEqual([BEGIN, END, END]);
  });
});

it("explains the frame on the finder's picture where there is one in sight, and has an arrow to it where not", async () => {
  const at = await evening(running);
  const { take } = await import("../console");
  const live = { preview_seq: 4, stars: 40, time: at.now.session.time, report: { detected: [] } };
  await act(async () => take(live as unknown as LiveReport));
  await lineUp();
  const arrow = () => [...document.querySelectorAll(".marks text")].map((t) => t.textContent);
  const caption = () => document.querySelector(".plate")?.textContent;
  expect(caption()).toBe("Finder camera, live. The frame is the camera's view.");
  expect(arrow()).not.toContain("camera");
  photo(at, { centre: looks(-968, 0) });
  await heard();
  expect(caption()).toBe("Finder camera, live");
  expect(arrow()).toContain("camera");
});

describe("another page meanwhile", () => {
  it("says who has the camera, and gets it back", async () => {
    const at = await evening(running);
    await tap("Choose M42");
    expect(headline()).toBe("The camera is busy");
    expect(screen.getByText("The finder is being lined up, 2.1° to go.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Photograph M42" })).toBeNull();
    // It never comes up by itself.
    expect(sheet()).toBeNull();
    await tap("Stop that");
    expect(orders(at)).toEqual([END]);
    expect(button("Photograph M42")).toBeTruthy();
  });

  it("says so where darks are taken", async () => {
    const at = await evening(running);
    await act(async () => (await import("../actions")).toDarks());
    expect(headline()).toBe("The camera is busy");
    await tap("Stop that");
    expect(orders(at)).toEqual([END]);
    expect(headline()).not.toBe("The camera is busy");
  });

  it("hears of it at the first order for the camera, if that is sooner", async () => {
    const at = await evening();
    await tap("Choose M42");
    at.refuse.push(["/api/imaging/run", 409, "the imaging camera is held by the finder alignment"]);
    await tap("Photograph M42");
    expect(screen.getByRole("alert").textContent).toBe(
      "The finder is being lined up with the camera. Stop that first.",
    );
  });

  it("asks before the eyepiece goes in", async () => {
    const at = await evening(running);
    await act(async () => void (await (await import("../actions")).chooseKind("visual")));
    expect(screen.getByRole("heading", { name: "Stop lining up the finder?" })).toBeTruthy();
    expect(orders(at)).toEqual([]);
    await tap("Switch to the eyepiece");
    await waitFor(() => expect(at.told.at(-1)).toMatch(/^PUT \/api\/setup\/kind/));
    expect(orders(at)).toEqual([END]);
  });

  it("keeps the length that somebody set for the photos", async () => {
    const at = await evening();
    await lineUp();
    await heard();
    expect((at.now.imaging["settings"] as Body)["exposure_ms"]).toBe(500);
    expect((await import("../console")).getNight().imaging!.settings!.exposure_ms).toBe(30_000);
  });
});
