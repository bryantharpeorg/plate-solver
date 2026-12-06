// Oracles: 070 US9-S1–S3 and FR-018's worked arithmetic. The frame's box answers
// getBoundingClientRect with left 0, top 0, width 400 and height 266, stubbed here;
// every point is clientX, clientY. No expected transform comes from the component.
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { image } from "../test/image";
import { PAIRED, V_STACKING } from "../test/imageViews";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The figure's picture frame (the element holding the image), its box stubbed. */
async function stackFrame(): Promise<{ frame: HTMLElement; picture: HTMLElement }> {
  image(V_STACKING, { session: PAIRED });
  const figure = await screen.findByRole("figure", { name: "Stack picture" });
  const picture = within(figure).getByRole("img", { name: "Stack of 648 subs" });
  const frame = picture.parentElement!;
  vi.spyOn(frame, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 400,
    bottom: 266,
    width: 400,
    height: 266,
    toJSON: () => ({}),
  });
  return { frame, picture };
}

it("US9-S1: a double click toggles the zoom between 1 and 3 about the pointer", async () => {
  const { frame, picture } = await stackFrame();
  fireEvent.doubleClick(frame, { clientX: 100, clientY: 50 });
  expect(picture.style.transform).toBe("translate(-200px, -100px) scale(3)");
  fireEvent.doubleClick(frame, { clientX: 100, clientY: 50 });
  expect(picture.style.transform).toBe("");
});

it("US9-S2: the wheel multiplies the scale below zero delta and divides it above", async () => {
  const { frame, picture } = await stackFrame();
  fireEvent.wheel(frame, { deltaY: -100, clientX: 0, clientY: 0 });
  expect(picture.style.transform).toBe("translate(0px, 0px) scale(1.25)");
  for (let i = 0; i < 10; i += 1) {
    fireEvent.wheel(frame, { deltaY: -100, clientX: 0, clientY: 0 });
  }
  expect(picture.style.transform).toBe("translate(0px, 0px) scale(4)");
  fireEvent.wheel(frame, { deltaY: 100, clientX: 0, clientY: 0 });
  expect(picture.style.transform).toBe("translate(0px, 0px) scale(3.2)");
});

it("US9-S3: two pointers scale about their midpoint, then one drags within the frame", async () => {
  const { frame, picture } = await stackFrame();
  fireEvent.pointerDown(frame, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
  fireEvent.pointerDown(frame, { pointerId: 2, clientX: 200, clientY: 100, button: 0 });
  fireEvent.pointerMove(frame, { pointerId: 2, clientX: 300, clientY: 100 });
  expect(picture.style.transform).toBe("translate(-200px, -100px) scale(2)");
  fireEvent.pointerUp(frame, { pointerId: 1, clientX: 100, clientY: 100 });
  fireEvent.pointerUp(frame, { pointerId: 2, clientX: 300, clientY: 100 });

  fireEvent.pointerDown(frame, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
  fireEvent.pointerMove(frame, { pointerId: 1, clientX: 60, clientY: 80 });
  expect(picture.style.transform).toBe("translate(-240px, -120px) scale(2)");
  fireEvent.pointerMove(frame, { pointerId: 1, clientX: 1000, clientY: 1000 });
  expect(picture.style.transform).toBe("translate(0px, 0px) scale(2)");
});
