// The button that turns a photo round: where it is, that the choice is one for every photo and is kept on the phone, and
// that a finger still means the same place in the sky afterwards.
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { button, fresh, headline, night, open, tap, type Body, type Recorded } from "./page";
import { finger, framing, look, pictures, shoot, shown } from "./telescope";

fresh();
pictures();
beforeEach(() => history.replaceState(null, "", "/"));

const NAME = "Turn the picture round";
const turnButton = () => screen.queryByRole("button", { name: NAME });
/** The newest of what fills the window, and not the one that is fading out. */
const inWindow = () => document.querySelector<HTMLElement>(".window .layer:not([data-gone]) .photo")!;
/** Degrees to the right that a picture is turned, and where its middle lies on the screen. */
function lies(picture: HTMLElement) {
  const { width, height, transform } = picture.style;
  const [, x, y, , turn = "0", scale] = /^translate\((.+?)px, (.+?)px\)( rotate\((\d+)deg\))? scale\((.+?)\)$/.exec(
    transform,
  )!;
  const [w, h, a] = [parseFloat(width), parseFloat(height), (Number(turn) * Math.PI) / 180];
  const [px, py] = [(w / 2) * Number(scale), (h / 2) * Number(scale)];
  return {
    turn: Number(turn),
    middle: [
      Math.round(Number(x) + px * Math.cos(a) - py * Math.sin(a)),
      Math.round(Number(y) + px * Math.sin(a) + py * Math.cos(a)),
    ],
  };
}

/** A window as tall as a phone's with a short sheet: a wide photo that fills it lies on its side there. */
function tall() {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(390);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(700);
}
afterEach(() => vi.restoreAllMocks());

/** A photograph of M42 that is under way, with so many photos in its picture. */
const stacking = () =>
  night("runStacking", (n) => {
    const preview = "/api/imaging/stack/preview.jpg?n=40";
    Object.assign(n.imaging["stack"] as Body, { stacked: 40, preview });
  });

/** A small copy of one's own photograph of a target, as the phone keeps it. */
const album = (target: string) =>
  localStorage.setItem(
    "finder.album",
    JSON.stringify({ [target]: { url: "data:,own", w: 720, h: 478, photos: 90, at: 1_700_000_000 } }),
  );

/** The page at a step, with a recorded night. */
async function at(stage: string, first: Recorded) {
  history.replaceState(null, "", `/${stage}`);
  await open(first);
}

describe("the button that turns a photo round", () => {
  it("is in the viewfinder, turns the photo a half turn further, and is kept for the next one and the next visit", async () => {
    const { told } = await look();
    await shoot();
    await framing();
    const before = lies(inWindow());
    expect(before.turn).toBe(90);
    await tap(NAME);
    expect(lies(inWindow())).toEqual({ turn: 270, middle: before.middle });
    expect(localStorage.getItem("finder.upright")).toBe("true");
    // It was a press on the button, and no hand on the picture.
    expect(headline()).toBe("On M42");
    const first = shown();
    await waitFor(() => expect(button("New photo")).toHaveProperty("disabled", false));
    await tap("New photo");
    await waitFor(() => expect(shown()).not.toBe(first));
    expect(lies(inWindow()).turn).toBe(270);
    expect(told.length).toBeGreaterThan(0);

    // The page is opened again on that phone.
    cleanup();
    await look();
    await shoot();
    await framing();
    expect(lies(inWindow()).turn).toBe(270);
    await tap(NAME);
    expect(lies(inWindow()).turn).toBe(90);
  });

  it("leaves a drag and the place that is asked for right", async () => {
    const { told } = await look();
    await shoot();
    await framing();
    await tap(NAME);
    const before = lies(inWindow()).middle;
    // To the right on the screen, once it is plain that it means to.
    await finger([
      [200, 200],
      [214, 200],
      [264, 200],
    ]);
    expect(lies(inWindow()).middle).toEqual([before[0]! + 50, before[1]]);
    told.length = 0;
    await tap("Move it there");
    // By hand: the photo is 1236 by 824 and lies on its side in a window of 390 by 452, so one of its pixels takes
    // 452 / 1236 = 0.3657 of the screen. Turned a quarter to the left, a way to the right on the screen is a way down
    // the photo: 50 / 0.3657 = 136.7 pixels. A pixel is 0.00061°, so that is 0.0834° = 5.0'. What comes to the middle
    // lay above it in the photo, which has north up.
    await waitFor(() => expect(told[0]).toBe(`PUT /api/session {"target":"M42 5' N"}`));
  });

  it("is not pressed by itself, and neither is what a drag starts on", async () => {
    await look();
    await shoot();
    await framing();
    expect(lies(inWindow()).turn).toBe(90);
    expect(localStorage.getItem("finder.upright")).toBeNull();
    const at_ = { clientX: 40, clientY: 400, isPrimary: true, button: 0, pointerId: 1 };
    await act(async () => void fireEvent.pointerDown(button(NAME), at_));
    await act(async () => void fireEvent.pointerMove(button(NAME), { ...at_, clientX: 140 }));
    await act(async () => void fireEvent.pointerUp(button(NAME), { ...at_, clientX: 140 }));
    expect(headline()).toBe("On M42");
  });

  it("is on the page of a running photograph and up close, and a press on it opens nothing", async () => {
    tall();
    await at("#shoot", stacking());
    await waitFor(() => expect(turnButton()).not.toBeNull());
    expect(lies(inWindow()).turn).toBe(90);
    await tap(NAME);
    expect(lies(inWindow()).turn).toBe(270);
    expect(screen.queryByRole("dialog")).toBeNull();

    await tap("Look closer");
    const up = screen.getByRole("dialog", { name: "The photo up close" });
    const plane = () => within(up).getByRole("img", { name: /\w/ });
    await waitFor(() => expect(lies(plane()).turn).toBe(270));
    const middle = lies(plane()).middle;
    // In the middle of the screen, which here is as large as the window behind it.
    expect(middle).toEqual([195, 350]);
    await act(async () => within(up).getByRole("button", { name: NAME }).click());
    expect(lies(plane())).toEqual({ turn: 90, middle });
  });

  it("is on one's own photograph of the target while a photograph waits for its picture", async () => {
    tall();
    album("M42");
    await at("#shoot", night("runTracking"));
    await waitFor(() => expect(turnButton()).not.toBeNull());
    const own = () => screen.getByRole("img", { name: /^Your photograph of/ });
    const before = lies(own());
    expect(before.turn).toBe(90);
    await tap(NAME);
    expect(lies(own())).toEqual({ turn: 270, middle: before.middle });
  });

  it.each([
    ["focusing", "#focus"],
    ["darks", "#darks"],
  ])("is followed on the %s page, which has no button of its own", async (_, stage) => {
    tall();
    localStorage.setItem("finder.upright", "true");
    vi.stubGlobal("scrollTo", () => {});
    await at(
      stage,
      night("focused", (n) => {
        n.imaging["run"] = null;
        const frame = n.imaging["frame"] as Body;
        const purpose = stage === "#darks" ? "dark" : "focus";
        n.imaging["frame"] = { ...frame, purpose, preview: "/api/imaging/frames/82/preview.jpg" };
      }),
    );
    await waitFor(() => expect(screen.getByText("The camera's last photo")).toBeTruthy());
    await waitFor(() => expect(lies(inWindow()).turn).toBe(270));
    expect(turnButton()).toBeNull();
  });

  it.each([
    ["on a wide screen, where it isn't turned", [1000, 500], [618, 411]],
    ["for a square one", [390, 452], [500, 500]],
  ])("is not there %s", async (_, [wide, high], [w, h]) => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(wide!);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(high!);
    vi.stubGlobal("Image", function () {
      const img = document.createElement("img");
      Object.defineProperties(img, { naturalWidth: { value: w }, naturalHeight: { value: h } });
      setTimeout(() => img.dispatchEvent(new Event("load")));
      return img;
    });
    localStorage.setItem("finder.upright", "true");
    await look();
    await shoot();
    await framing();
    await waitFor(() => expect(inWindow().style.transform).toContain("scale"));
    expect(inWindow().style.transform).not.toContain("rotate");
    expect(turnButton()).toBeNull();
  });
});
