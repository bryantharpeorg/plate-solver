import { describe, expect, it } from "vitest";
import { besideWhich, northOf, reached } from "./glow";
import { focusView, moveView, road, stageNow, type Facts } from "./guide";
import { glows, SIGHTS } from "./sky/sights";
import nights from "./test/nights.json";

const M42 = { ...nights.there.session.target, id: "NGC 1976", messier: "M42" };
const place = (id: string) => ({ ...M42, id, messier: null });
const BESIDE = place("M42 60' N");

/** A camera night on its second evening, with the telescope at a target that it follows. */
function at(target: { id: string; messier: string | null }, change: (f: Facts) => void = () => {}): Facts {
  const { session, ...rest } = structuredClone(nights.nextNight) as unknown as Omit<Facts, "online" | "now">;
  const f: Facts = { ...rest, online: true, now: session!.time ?? 0, session };
  Object.assign(session!, {
    target,
    goto: { ...nights.there.session.goto, target_id: target.id },
    track: { ...nights.there.session.track, target },
  });
  change(f);
  return f;
}
/** Just focused, with the stars this wide. An earlier night's best is 3.1 px. */
const read = (value: number, verdict: string) => (f: Facts) => {
  const { aid } = structuredClone(nights.focused.imaging.focus);
  f.imaging!.focus!.aid = { ...aid, verdict, since: f.now - 60, median: { ...aid.median, value } } as never;
};
const small = (f: Facts) => focusView(f).more.map((m) => m.label);

describe("focusing beside a bright nebula", () => {
  it("is only for targets with a very bright middle, all of them on the list", () => {
    expect(SIGHTS.map((s) => s.id).filter(glows)).toEqual(["M8", "M31", "M42"]);
  });

  it("is offered on the target itself, framed or not, and nowhere else", () => {
    const [last, beside] = ["Use last time's focus", "Focus beside it"];
    for (const target of [M42, place("M42 6.2' W 2.1' N")]) expect(small(at(target))).toEqual([last, beside]);
    for (const target of [BESIDE, { ...M42, id: "Mel 22", messier: "M45" }]) expect(small(at(target))).toEqual([last]);
  });

  it("is offered while no star is found, but never in the middle of a photograph", () => {
    const looking = (f: Facts) => (f.imaging = { ...f.imaging!, ...structuredClone(nights.rough.imaging) } as never);
    expect(small(at(M42, looking))).toEqual(["Stop focusing", "Focus beside it"]);
    const paused = at(M42, (f) => (f.imaging = structuredClone(nights.runFocusPause.imaging) as never));
    expect(small(paused)).not.toContain("Focus beside it");
  });

  it("explains wide stars sooner than other optics do, and says nothing where they are sharp", () => {
    expect(small(at(M42, read(4.6, "clearly_out")))).toEqual(["Use it anyway", "Focus beside it"]);
    expect(small(at(M42, read(3.5, "slightly_soft")))).toEqual(["Focus again", "Focus beside it"]);
    expect(small(at(M42, read(3.2, "good")))).toEqual(["Focus again", "I changed the optics"]);
    expect(small(at(BESIDE, read(4.6, "clearly_out")))).toEqual(["Use it anyway", "I changed the optics"]);
  });

  it("is over with the way back, on every screen", () => {
    const back = { deed: "focus.back", label: "Back to M42" };
    const f = at(BESIDE, read(3.2, "good"));
    expect(stageNow(f)).toBe("focus");
    expect(focusView(f)).toMatchObject({ title: "In focus", main: back });
    // There is nothing to photograph there, so the last step has nothing else to show.
    expect(road(f, "focus").at(-1)).toMatchObject({ id: "finish", to: null, idle: true });
    // Whoever has thought better of it has the same way back.
    f.asItWas = f.now;
    delete f.imaging!.focus!.aid;
    expect(focusView(f)).toMatchObject({ title: "Using last time's focus", main: back });
    // The next evening the console still has that place as its target, and the telescope is not there.
    delete f.session!.goto;
    f.session!.track!.wanted = false;
    expect([stageNow(f), focusView(f).main?.label]).toEqual(["choose", "Choose a target"]);
  });

  it("says where it goes in words, not by the console's name for the place", () => {
    const g = nights.going.session.goto;
    const say = (state: string) =>
      moveView(at(BESIDE, (f) => (f.session!.goto = { ...g, state, target_id: BESIDE.id } as never)));
    expect(say("slewing").title).toBe("Moving to the place beside M42");
    expect(say("failed").title).toBe("Didn't reach the place beside M42");
    expect(say("halted")).toMatchObject({
      line: "It was on its way to the place beside M42.",
      main: { label: "Carry on" },
    });
  });
});

describe("the place beside it", () => {
  it("is known by the name the console gives it, on any phone", () => {
    expect(northOf("M42")).toBe("M42 1d N");
    expect(besideWhich(BESIDE)).toBe("M42");
    // One that was framed, one whose middle isn't as bright, a target itself, and nothing at all.
    for (const id of ["M42 6.2' W 2.1' N", "M42 3' E 60' N", "M45 60' N", "NGC 1976"])
      expect(besideWhich({ id })).toBeNull();
    expect(besideWhich(null)).toBeNull();
  });

  it("is reached once the telescope has come to a stand there and follows it", () => {
    const { goto, track } = nights.there.session;
    const now = (move: object, held: object = {}) =>
      reached(
        {
          target: BESIDE,
          goto: { ...goto, target_id: BESIDE.id, ...move },
          track: { ...track, target: BESIDE, ...held },
        } as never,
        BESIDE.id,
      );
    // The order has been taken, and the last move is still the one to the nebula.
    expect(now({ target_id: M42.id })).toBe("soon");
    expect([now({ state: "slewing" }), now({ state: "correcting" })]).toEqual(["soon", "soon"]);
    expect([now({}, { state: "armed" }), now({})]).toEqual(["soon", "now"]);
    // Stopped on the way or once it was there, or sent somewhere else.
    expect([now({ state: "halted" }), now({ state: "failed" }), now({}, { wanted: false })]).toEqual(
      Array(3).fill("never"),
    );
    expect(reached({ target: M42, goto, track } as never, BESIDE.id)).toBe("never");
  });
});
