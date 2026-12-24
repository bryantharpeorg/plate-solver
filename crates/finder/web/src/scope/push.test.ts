import { describe, expect, it } from "vitest";
import type { Guidance, ObservingSession, SetupView } from "../api";
import type { Facts } from "./guide";
import { toConsole } from "./position";
import { close, leading, pace, pushView, reached, resting, settled, wayTo, type Reach } from "./push";
import { moonFrom } from "./sky/moon";

const T = 1798000000;
/** On the way to M42 on a night without motors, so far from it. */
function facts(guidance: Partial<Guidance> = {}, change: (f: Facts) => void = () => {}): Facts {
  const f = {
    online: true,
    now: T,
    matched: T,
    session: {
      target: { id: "NGC 1976", messier: "M42" },
      pointing: { time: T },
      guidance: { class: "pointable", ...guidance },
    },
    setup: { steps: [{ id: "line_up", state: "done" }] },
  } as unknown as Facts;
  change(f);
  return f;
}
/** What is said at that distance, whatever was said before. */
const said = (f: Facts, was: Reach | null = null, note?: string) => {
  const way = wayTo(f);
  const v = pushView(f, way, way.off != null ? reached(was, way.off) : was, note);
  return [v.title, v.line ?? null, v.main?.label ?? null, ...v.more.map((a) => a.label)];
};

describe("pushing it to a target by hand", () => {
  it("says how near it is, by the distance on the sky and not by the turns", () => {
    // Almost overhead: a long way round for the base, and next to nothing on the sky.
    const high = { turn_deg: 60, tilt_deg: 0.4, separation_deg: 1.4 };
    expect(said(facts(high))).toEqual(["Nearly", "1.4° to go.", null, "Another target"]);
    expect(said(facts({ separation_deg: 29 }))).toEqual([
      "Push it to M42",
      null,
      null,
      "Another target",
      "Look around",
    ]);
    expect(said(facts({ separation_deg: 0.1 }), "nearly", "Wings of light")).toEqual([
      "On M42",
      "Wings of light. It drifts out in a minute or two.",
      "Next target",
    ]);
  });

  it("does not claim that it is in an eyepiece nobody has lined up", () => {
    const f = facts({ separation_deg: 0.1 }, (f) => (f.setup!.steps[0]!.state = "skipped"));
    expect(said(f)).toEqual([
      "Close to M42",
      "The eyepiece isn't lined up yet, so look around for it.",
      "Next target",
      "Line up the eyepiece",
    ]);
  });

  it("finds it for the camera's sake too, where no eyepiece is in the focuser", () => {
    const f = facts({ separation_deg: 0.1 }, (f) => {
      f.setup!.steps[0]!.state = "not_done";
      f.setup!.kind = "imaging";
      f.session!.session_kind = "imaging";
    });
    // Nor is it told then what that would show.
    expect(said(f, "on", "Wings of light").slice(0, 2)).toEqual(["On M42", "It drifts out in a minute or two."]);
  });

  it("keeps to what it has said while a hand shakes", () => {
    expect([reached(null, 0.3), reached("nearly", 0.2), reached("on", 0.3), reached("on", 0.41)]).toEqual([
      "nearly",
      "on",
      "on",
      "nearly",
    ]);
    expect([reached("far", 2.1), reached("nearly", 2.1), reached("nearly", 2.4)]).toEqual(["far", "nearly", "far"]);
    expect([close(false, 3.5), close(true, 3.5), close(false, 2.9), close(true, 4.1)]).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });

  it("asks for a moment's rest when the stars are gone, and looks for the reason when that does not help", () => {
    expect(said(facts({ stale: true }), "far")).toEqual(["Hold still", null, null, "Another target"]);
    const long = facts({ stale: true }, (f) => {
      f.matched = T - 60;
      f.session!.pointing!.time = T - 60;
    });
    expect(said(long, "far")[1]).toMatch(/^It can't see the stars\. Check the finder's cap/);
    // The Moon blinds it by itself, and nobody needs a finder for that.
    long.session!.site = { lat_deg: 35, lon_deg: -75, name: null } as never;
    long.session!.target!.messier = null;
    long.session!.target!.id = toConsole(moonFrom({ lat: 35, lon: -75 }, T));
    expect(said(long, "far")[1]).toBe(
      "Beside the Moon it is too bright for the finder. Go the rest of the way by eye.",
    );
    expect(
      said(
        { ...long, session: { ...long.session!, guidance: { class: "pointable", separation_deg: 9 } as never } },
        "far",
      )[0],
    ).toBe("Push it to the Moon");
  });

  it("says when there is a way there, where there is none now", () => {
    const low = said(facts({ class: "too_low", rise: T + 5400 }));
    expect(low[0]).toBe("M42 is too low");
    expect(low[1]).toMatch(/^High enough at .+, in 1 h 30 min\.$/);
    expect(low.slice(2)).toEqual(["Another target"]);
    const tomorrow = said(facts({ class: "below_horizon", rise: T + 20 * 3600 }));
    expect(tomorrow.slice(0, 2)).toEqual(["M42 isn't up", "It doesn't get high enough again tonight."]);
    expect(said(facts({ class: "too_low", never: true }))[1]).toBe("It never gets high enough here.");
    expect(said(facts({ class: "sun_guard" }))[0]).toBe("M42 is too close to the Sun");
  });

  it("goes by the finder camera's own report when that is the newer, and never by one about another target", () => {
    const live = (time: number) => ({ time, guidance: { class: "pointable", separation_deg: 5 } }) as Facts["live"];
    const at = (more: Partial<Facts>) => wayTo(facts({ separation_deg: 9 }, (f) => Object.assign(f, more))).off;
    expect(at({ live: live(T + 1) })).toBe(5);
    expect(at({ live: live(T - 1) })).toBe(9);
    expect(at({ live: live(T + 1), toward: { id: "NGC 1976", at: T + 2 } })).toBe(9);
    // What it said last is worth nothing once it has gone quiet.
    expect(wayTo(facts({ separation_deg: 9, stale: true })).off).toBeNull();
  });
});

describe("something else that is chosen meanwhile, in the chat or on another phone", () => {
  const byHand = (more: Partial<Facts> = {}) =>
    facts({}, (f) =>
      Object.assign(f, { toward: { id: "NGC 1976", at: T - 60 }, setup: { steps: [PUSH_ONLY] }, ...more }),
    );
  const PUSH_ONLY = { id: "first_solve", state: "skipped", note: "Push-to only" };
  const m45 = { target: { id: "M 45" } } as Pick<ObservingSession, "target">;

  it("is where it is pushed to from then on", () => {
    expect(leading(byHand(), m45, T)).toEqual({ id: "M 45", at: T });
    const same = byHand();
    expect(leading(same, { target: same.session!.target! }, T)).toBe(same.toward);
  });

  it("changes nothing where nobody pushes, or motors do", () => {
    for (const f of [byHand({ toward: null }), byHand({ setup: { steps: [] } as unknown as SetupView })])
      expect(leading(f, m45, T)).toBe(f.toward);
    // What was pushed to on another night is no business of this one's.
    const old = byHand({ toward: { id: "NGC 1976", at: T - 86_400 } });
    expect(leading(old, m45, T)).toBe(old.toward);
    expect(leading(byHand(), { target: null }, T)).toMatchObject({ id: "NGC 1976" });
  });
});

describe("a tube that stands still", () => {
  const at = { alt: 40, az: 359.99 };

  it("is one that a hand only shakes, and has not been pushed since", () => {
    const rest = resting(null, at, T);
    expect(resting(rest, { alt: 40.02, az: 0.01 }, T + 3).since).toBe(T);
    expect(resting(rest, { alt: 40.2, az: 0.01 }, T + 3).since).toBe(T + 3);
  });

  it("is worth a picture when that is as new, and the stars are not smeared", () => {
    const seen = (time: number) => ({ time }) as Facts["live"];
    const f = (more: Partial<Facts>) => ({
      now: T + 6,
      live: seen(T + 6),
      shown: seen(T + 2),
      matched: T + 6,
      ...more,
    });
    const rest = resting(null, at, T);
    expect(settled(rest, f({}) as Facts)).toBe(true);
    expect(settled(rest, f({ now: T + 4 }) as Facts)).toBe(false);
    expect(settled(rest, f({ shown: seen(T - 1) }) as Facts)).toBe(false);
    expect(settled(rest, f({ matched: T + 3 }) as Facts)).toBe(false);
  });
});

it("beeps faster the nearer it is", () => {
  const beats = [40, 20, 5, 1, 0.3].map(pace);
  expect([...beats].sort((a, b) => b - a)).toEqual(beats);
  expect(beats[0]).toBeLessThan(2);
  expect(beats.at(-1)).toBeLessThan(0.25);
});
