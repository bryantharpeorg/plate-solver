// A tap beside another finger. A browser makes no click of it, and whoever holds a phone in one hand has a thumb there.
import { fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fresh, later, night, open, stop } from "./page";

fresh();

/** The fingers on the glass. A browser tells of each that comes or goes, and of all that are there. */
let glass: { identifier: number; target: Element; clientX: number; clientY: number }[] = [];
beforeEach(() => void (glass = []));
/** One comes down there, and is lifted when that is called: at that place too, unless another one is said. */
const finger = (target: Element, clientX = 100) => {
  const touch = { identifier: glass.length, target, clientX, clientY: 300 };
  glass.push(touch);
  fireEvent.touchStart(target, { touches: [...glass], changedTouches: [touch] });
  return (to = clientX) => {
    glass = glass.filter((other) => other !== touch);
    fireEvent.touchEnd(target, { touches: [...glass], changedTouches: [{ ...touch, clientX: to }] });
  };
};
/** A button of its own, and how often it was pressed. */
const own = (words: string) => {
  const button = document.body.appendChild(document.createElement("button"));
  button.textContent = words;
  const pressed = vi.fn();
  button.addEventListener("click", pressed);
  return { button, pressed };
};

describe("a tap beside a thumb that rests on the screen", () => {
  it("stops the telescope", async () => {
    const at = await open(night("going"));
    finger(document.body);
    finger(stop()!)();
    await waitFor(() => expect(at.told).toEqual(["POST /api/stop"]));
  });

  it("stops it too where the thumb came second", async () => {
    const at = await open(night("going"));
    const lift = finger(stop()!);
    finger(document.body);
    lift();
    await waitFor(() => expect(at.told).toEqual(["POST /api/stop"]));
  });

  it("stops it however long it was held, and presses nothing else that a thumb has only rested on", async () => {
    const at = await open(night("going"));
    const { button, pressed } = own("End and save");
    const [thumb, other] = [finger(button), finger(stop()!)];
    await later(550);
    thumb();
    other();
    expect(pressed).not.toHaveBeenCalled();
    await waitFor(() => expect(at.told).toEqual(["POST /api/stop"]));
  });

  it("presses every other button as well, and what lies in it", async () => {
    await open(night("going"));
    const { button, pressed } = own("");
    const words = button.appendChild(document.createElement("small"));
    finger(document.body);
    finger(words)();
    expect(pressed).toHaveBeenCalledTimes(1);
    // Where there is no button, there is nothing to press.
    const clicked = vi.fn();
    document.body.addEventListener("click", clicked);
    finger(document.body)();
    document.body.removeEventListener("click", clicked);
    expect(clicked).not.toHaveBeenCalled();
  });

  it("is none where the finger went elsewhere", async () => {
    await open(night("going"));
    const { button, pressed } = own("Close");
    finger(document.body);
    finger(button)(140);
    expect(pressed).not.toHaveBeenCalled();
  });

  it("is left to the browser once no other finger is there", async () => {
    await open(night("going"));
    const { button, pressed } = own("Close");
    const thumb = finger(document.body);
    finger(document.body)();
    thumb();
    finger(button)();
    expect(pressed).not.toHaveBeenCalled();
  });
});
