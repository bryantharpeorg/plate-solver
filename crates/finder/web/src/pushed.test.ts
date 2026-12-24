import { describe, expect, it } from "vitest";
import { letGo, overhead, pushed } from "./pushed";

describe("a telescope that was pushed by hand", () => {
  it("says that it will hold, then that it does, and what it was moved off", () => {
    const f = { now: 100 };
    expect(pushed({ state: "moving" }, "M42", f)).toEqual({
      title: "Moved by hand",
      line: "It will hold wherever you let go.",
    });
    const held = { state: "following", ra_deg: 84, dec_deg: -5, at: 1 } as const;
    expect(pushed(held, "M42", f)).toEqual({ title: "Holding where you left it", line: "You moved it off M42." });
    // It was on a patch of sky with no name before, and there is nothing to have moved it off.
    expect(pushed(held, "", f)).toEqual({ title: "Holding where you left it" });
    expect(pushed(undefined, "M42", f)).toBeNull();
  });

  it("was not, where it has only given a little as it took hold", () => {
    const [moving, after] = [{ state: "moving" }, { state: "following", ra_deg: 84, dec_deg: -5, at: 104 }] as const;
    // It was told to on this phone, at 100.
    expect(pushed(moving, "", { now: 103, heldHere: 100 })).toBeNull();
    expect(pushed(after, "", { now: 300, heldHere: 100 })).toBeNull();
    // A hand that comes later is one.
    expect(pushed(moving, "", { now: 112, heldHere: 100 })?.title).toBe("Moved by hand");
    expect(pushed({ ...after, at: 130 }, "", { now: 300, heldHere: 100 })?.title).toBe("Holding where you left it");
  });
});

describe("a telescope that lets go", () => {
  const why = (ended_reason?: string, off?: number) => letGo("M42", { ended_reason }, off).line;

  it("says why, in words for somebody in the dark", () => {
    expect(letGo("M42", { ended_reason: "too_low" })).toEqual({
      title: "Not following M42",
      line: "It has sunk too low to follow.",
    });
    expect(why("sun_up")).toBe("The Sun is up.");
    expect(why("link_lost")).toBe("The mount stopped answering. Check its cable, then go again.");
    expect(why("the mount was power-cycled")).toBe("The mount lost power and came back.");
    // Whatever else the console gives as the reason is for its log.
    expect(why("the azimuth axis turned 3.6′ but the telescope moved 1.7′: check the mount")).toBe(
      "It lost its hold. Check the mount for a snag or a slipping clutch.",
    );
  });

  it("does not say that it is about to leave the view when it has left", () => {
    expect(why("stopped", 0.1)).toBe("Following is off. It will drift out of view in a minute or two.");
    expect(why("stopped", 2.4)).toBe("Following is off, and it has drifted out of view.");
    expect(why()).toBe("Following is off. It will drift out of view in a minute or two.");
  });

  it("goes on by itself after something that passes overhead", () => {
    expect(overhead("M42").title).toBe("M42 is passing overhead");
    expect(overhead("").title).toBe("This spot is passing overhead");
    expect(overhead("M42").line).toMatch(/picks up again by itself/);
  });
});
