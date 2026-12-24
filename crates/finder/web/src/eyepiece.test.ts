import { describe, expect, it } from "vitest";
import { holdable, letGoOf, lookView, namedView, spot, steerable, unheld, type EyeView } from "./eyepiece";
import type { Facts } from "./guide";
import nights from "./test/nights.json";

/** A night from the simulated console, with the eyepiece lined up. */
function facts(name: keyof typeof nights, change: (f: Facts) => void = () => {}): Facts {
  const night = structuredClone(nights[name]) as unknown as Omit<Facts, "online" | "now">;
  const f: Facts = { ...night, online: true, now: night.session?.time ?? 0 };
  f.setup!.steps.find((s) => s.id === "line_up")!.state = "done";
  change(f);
  return f;
}
const all = (v: EyeView) => [v.title, v.line ?? null, v.main?.label ?? null, ...v.more.map((a) => a.label)];
const track = (f: Facts, more: object) => void (f.session!.track = { ...f.session!.track!, ...more });
const off = (reason: string) => ({ wanted: false, state: "off", ended_reason: reason }) as const;
/** Pushed so many degrees away since. */
const moved = (f: Facts, by: number) => void (f.session!.pointing!.dec_deg! += by);
const orion = { report: { pointing: { constellation: { abbr: "Ori", name: "Orion" } } } } as Facts["shown"];
const M43 = { id: "M43", name: "De Mairan's Nebula", kind: "nebula", ra: 83.88075, dec: -5.26747 } as const;

describe("what is said at the eyepiece", () => {
  it("of a target that is followed", () => {
    expect(all(lookView(facts("there")))).toEqual([
      "Great Orion Nebula",
      "38° up in the southeast.",
      "Next target",
      "Stop following",
    ]);
    const low = facts("there", (f) => (f.session!.guidance!.class = "too_low"));
    expect(lookView(low).title).toBe("M42 is getting low");
    // What it says of the sky is about what was chosen last, which is not what is held.
    low.session!.target = { ...low.session!.target!, id: "NGC 2632", messier: "M44" };
    expect(lookView(low).title).toBe("Great Orion Nebula");
  });

  it("while the mount has to wait, or takes hold of it", () => {
    const wait = lookView(facts("there", (f) => track(f, { state: "keyhole_wait" })));
    expect(all(wait).slice(0, 3)).toEqual([
      "M42 is passing overhead",
      "This mount can't follow straight up. It picks up again by itself.",
      null,
    ]);
    const again = lookView(facts("there", (f) => track(f, { state: "restarting" })));
    expect(all(again).slice(0, 2)).toEqual(["On M42", "Taking hold of it again."]);
  });

  it("while somebody pushes it, and when they let go", () => {
    const f = facts("there", (f) => track(f, { push: { state: "moving" } }));
    expect(all(lookView(f))).toEqual(["Moved by hand", "It will hold wherever you let go.", null]);
    expect(steerable(f)).toBe(false);
    moved(f, 2);
    expect(spot(f)?.dec).toBe(f.session!.pointing!.dec_deg);
    track(f, { push: { state: "following", ra_deg: 84, dec_deg: -4, at: f.now } });
    expect(all(lookView(f)).slice(0, 3)).toEqual(["Holding where you left it", "You moved it off M42.", "Back to M42"]);
    // How far things are counts from there now, and not from M42.
    expect(spot(f)).toEqual({ id: "M42", ra: 84, dec: -4 });
    expect(namedView(f, M43).line).toBe("Nebula, 1.3° away.");
    // A bare spot is nothing to go back to.
    track(f, { target: { id: "here" } });
    f.shown = orion;
    expect(all(lookView(f)).slice(1, 3)).toEqual(["In Orion, 38° up in the southeast.", "Choose a target"]);
  });

  it("when it was pushed while the console measures the mount's slack, and minds no push", () => {
    /** How far it is, in arcseconds, from the place it is told to hold, by the console's own count. */
    const strays = (f: Facts, distance_arcsec: number) =>
      track(f, { readout: { ...f.session!.track!.readout, distance_arcsec } });
    const f = facts("there", (f) => strays(f, 5400));
    moved(f, 1.6);
    expect(all(lookView(f))).toEqual(["Moved off M42", "It's 1.6° away.", "Back to M42", "Next target"]);
    // It takes no step until it is back.
    expect(steerable(f)).toBe(false);
    // Sent there with the arrows it holds that place, and whoever did that knows.
    strays(f, 8);
    expect(lookView(f).title).toBe("Great Orion Nebula");
    expect(steerable(f)).toBe(true);
    // The count is of the last minute, and it may be back by now.
    strays(f, 1200);
    moved(f, -1.6);
    expect(lookView(f).title).toBe("Great Orion Nebula");
  });

  it("when it has let go, for as long as it still points about there", () => {
    const f = facts("halted");
    expect(all(lookView(f))).toEqual([
      "Not following M42",
      "Following is off. It will drift out of view in a minute or two.",
      "Go to M42",
      "Hold this spot",
      "Next target",
    ]);
    // It can't go back to what has set.
    track(f, off("too_low"));
    expect(lookView(f).main?.label).toBe("Choose a target");
    expect(letGoOf(f)?.messier).toBe("M42");
    moved(f, 9);
    f.shown = orion;
    expect(letGoOf(f)).toBeNull();
    expect(lookView(f).title).toBe("In Orion");
  });

  it("on something else than it had let go of, sent there in the chat without following it", () => {
    const f = facts("there", (f) => {
      const { target } = f.session!.track!;
      track(f, { ...off("stopped"), target: { ...target!, id: "NGC 1", messier: null, ra_deg: 200, dec_deg: 40 } });
    });
    expect(letGoOf(f)?.messier).toBe("M42");
    expect(lookView(f)).toMatchObject({ title: "Not following M42", main: { label: "Go to M42" } });
  });

  it("while it can't see the stars, and nobody knows where it points", () => {
    const f = facts("swung", (f) => Object.assign(f.session!, { target: null, field: { unsolved_s: 90 } }));
    expect(lookView(f).title).toBe("Can't see the stars");
    expect(spot(f)).toBeNull();
    // What is held has not moved.
    expect(spot(facts("there", (f) => Object.assign(f.session!, { field: { unsolved_s: 90 } })))?.id).toBe("M42");
  });
});

describe("holding a bare spot", () => {
  it("is offered while the mount answers and the stars were seen a moment ago", () => {
    expect(holdable(facts("halted"))).toBe(true);
    expect(holdable(facts("halted", (f) => (f.now += 6)))).toBe(false);
    expect(holdable(facts("halted", (f) => (f.session!.mount!.connected = false)))).toBe(false);
    expect(holdable(facts("halted", (f) => (f.session!.pointing!.alt_deg = 12)))).toBe(false);
    // From a picture that somebody sent in, nobody knows where the telescope points.
    expect(holdable(facts("halted", (f) => (f.session!.pointing!.source = "upload")))).toBe(false);
    expect(holdable(facts("there"))).toBe(false);
  });

  it("never passes on the console's own words", () => {
    const reasons = [
      "Track is not tracking yet",
      "the mount is already moving",
      "the finder camera's last live solve is more than 5 s old",
      "here is below the minimum altitude",
      "here is not pointable: Sun guard",
      "no path keeps clear of the Sun guard, minimum altitude and cable wind",
      "no mount is connected",
      "something nobody has thought of",
    ];
    const words = reasons.map(unheld);
    expect(new Set(words).size).toBe(reasons.length);
    for (const w of words) expect(w).not.toMatch(/solve|altitude|guard|connected|nobody|track/i);
  });
});

describe("a name that was tapped", () => {
  it("is said to be in the same view only where the eyepiece takes both in, and is lined up", () => {
    const f = facts("there");
    expect(namedView(f, M43)).toMatchObject({
      title: "De Mairan's Nebula",
      tag: "M43",
      line: "Nebula, 8′ from M42. In the same view.",
      main: { label: "Go to M43" },
    });
    expect(namedView(f, { ...M43, dec: -4.8 }).line).toBe("Nebula, 36′ from M42.");
    f.setup!.steps.find((s) => s.id === "line_up")!.state = "skipped";
    expect(namedView(f, M43).line).toBe("Nebula, 8′ from M42.");
  });
});
