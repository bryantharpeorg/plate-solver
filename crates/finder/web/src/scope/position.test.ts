// Places in the sky without a name: read from the console, written for it, and written for people.
import { describe, expect, it } from "vitest";
import { lookView } from "./eyepiece";
import { cutOff, knownAs, moveView, runName, shootView, stageNow, type Facts } from "./guide";
import { inWords, isMoon, moonLine, plainly, positionOf, toConsole, underfoot } from "./position";
import { MOON, moonFrom } from "./sky/moon";
import nights from "./test/nights.json";
import { aimView, UNSEEN } from "./viewfinder";
import { capital } from "./words";

const SITE = { lat_deg: 35, lon_deg: -75, name: null } as never;
const NOW = Date.parse("2026-12-24T02:00:00Z") / 1000;
/** Where the console says the telescope was sent, when that was to the Moon so many hours ago. */
const sent = (hours: number) => toConsole(moonFrom({ lat: 35, lon: -75 }, NOW - hours * 3600));

describe("a place in the sky", () => {
  it("is read from the way the console writes it", () => {
    expect(positionOf("05h33m00.0s -05d03m00s")).toEqual({ ra: 83.25, dec: -5.05 });
    expect(positionOf("00h02m31.6s +00d00m36s")!.ra).toBeCloseTo(0.63167, 4);
    // Between the equator and one degree south only the sign says which side it is on.
    expect(positionOf("12h00m00.0s -00d30m00s")!.dec).toBe(-0.5);
    for (const name of ["M42", "NGC 281", "Saturn", "M42 19' W 9.5' N", "here", ""])
      expect(positionOf(name)).toBeNull();
  });

  it("is written so that the console reads the same place back", () => {
    for (const name of ["05h33m00.0s -05d03m00s", "23h59m59.9s +89d59m59s", "00h00m00.0s -00d30m00s"])
      expect(toConsole(positionOf(name)!)).toBe(name);
    // A hair under a full hour, and a full circle, are the next one.
    expect(toConsole({ ra: 359.99999, dec: -5.99999 })).toBe("00h00m00.0s -06d00m00s");
    expect(toConsole({ ra: 89.99999, dec: 0 })).toBe("06h00m00.0s +00d00m00s");
  });

  it("is shorter for people, with a minus as they print it", () => {
    const said = (name: string) => inWords(positionOf(name)!).replaceAll("\u00a0", " ");
    expect(said("05h33m00.0s -05d03m00s")).toBe("05h 33m, −5° 03′");
    expect(said("00h42m44.3s +41d16m09s")).toBe("00h 43m, +41° 16′");
    expect(said("23h59m45.0s -09d59m50s")).toBe("00h 00m, −10° 00′");
    expect(said("12h00m00.0s -00d30m00s")).toBe("12h 00m, −0° 30′");
  });
});

describe("what a target is called", () => {
  it("is only this spot while the telescope stands on it", () => {
    expect(underfoot("05h33m00.0s -05d03m00s")).toBe("this spot");
    // Told to hold wherever it was pointing, it is at a place that nobody can read the numbers of.
    expect([underfoot("here"), plainly("here")]).toEqual(["this spot", "this spot"]);
    expect(underfoot("M42")).toBe("M42");
    expect(underfoot("Moon")).toBe("the Moon");
  });

  it("leaves a name as it is, and writes a place out", () => {
    expect(plainly("NGC 281")).toBe("NGC 281");
    expect(plainly("Jupiter")).toBe("Jupiter");
    expect(plainly("05h33m00.0s -05d03m00s")).toBe("05h\u00a033m, −5°\u00a003′");
    expect(plainly("Moon")).toBe("the Moon");
    expect(capital(plainly("Moon"))).toBe("The Moon");
  });

  it("is the target's own name where that was framed, also as a folder has it", () => {
    for (const name of [plainly, underfoot]) {
      expect(name("M42 6.2' W 2.1' N")).toBe("M42");
      expect(name("NGC 281 5  W")).toBe("NGC 281");
    }
    // Of a place without a name a folder has the numbers without their marks, and nobody could read those.
    expect(plainly("05h34m36 0s  05d18m28s")).toBe("this spot");
  });

  it("knows the Moon's place, also when the telescope was sent there earlier tonight", () => {
    for (const hours of [0, 0.4, 3, 11.9]) expect(isMoon(sent(hours), SITE, NOW)).toBe(true);
    // The night before, it stood somewhere else.
    expect(isMoon(sent(24), SITE, NOW)).toBe(false);
    // Beside its way, and where nobody knows which way that is.
    expect(isMoon("05h33m00.0s -05d03m00s", SITE, NOW)).toBe(false);
    expect(isMoon(sent(0), null, NOW)).toBe(false);
  });

  it("says when the Moon has gone on from where the telescope was sent", () => {
    const line = (hours: number, lit = 0.62) => moonLine(sent(hours), lit, "45° up in the southeast", SITE, NOW);
    expect(line(0)).toBe("62% lit, 45° up in the southeast.");
    expect(line(0, 1)).toBe("Full, 45° up in the southeast.");
    // It goes about half a degree in an hour.
    expect(line(0.5)).toBe("62% lit, 45° up in the southeast.");
    expect(line(2)).toMatch(/^It has moved on by (0\.[89]|1\.[0-3])° since\.$/);
  });
});

describe("what the page says of one", () => {
  const SPOT = "05h33m00.0s -05d03m00s";
  const WORDS = "05h\u00a033m, −5°\u00a003′";
  /** A recorded night whose target is a place, with the evening and the site that the Moon's place is worked out for. */
  const on = (night: "there" | "runEnded" | "failed", id: string, change: (f: Facts) => void = () => {}): Facts => {
    const f: Facts = {
      ...(structuredClone(nights[night]) as unknown as Omit<Facts, "online" | "now">),
      online: true,
      now: NOW,
    };
    const target = { id, messier: null, common_names: [], ra_deg: 0, dec_deg: 0 } as never;
    Object.assign(f.session!, { site: SITE, target, guidance: null });
    Object.assign(f.session!.goto ?? {}, { target_id: id });
    Object.assign(f.session!.track ?? {}, { target });
    // It stands there, and the finder camera sees that.
    Object.assign(f.session!.pointing ?? {}, { ra_deg: 0, dec_deg: 0 });
    f.setup!.steps.find((s) => s.id === "line_up")!.state = "done";
    change(f);
    return f;
  };
  const letGo = (f: Facts) => void (f.session!.track = { wanted: false, state: "off" } as never);
  /** The finder saw no star it could match when the telescope had got there. */
  const blind = (f: Facts) => {
    letGo(f);
    Object.assign(f.session!.goto!, { state: "failed", reason: "no frame solved after settling" });
    // What the finder saw last was on the way there.
    f.session!.pointing!.time = f.now - 60;
  };
  const labels = (acts: { label: string }[]) => acts.map((a) => a.label);

  it("is this spot for as long as the telescope stands on it", () => {
    expect(lookView(on("there", SPOT)).title).toBe("Holding this spot");
    const low = on("there", SPOT, (f) => void (f.session!.guidance = { class: "too_low" } as never));
    expect(lookView(low).title).toBe("This spot is getting low");
    // Let go, it is somewhere to go back to, and that takes saying where.
    const off = lookView(on("there", SPOT, letGo));
    expect([off.title, off.main?.label]).toEqual([`Not following ${WORDS}`, `Go to ${WORDS}`]);
    const pushed = lookView(
      on("there", SPOT, (f) => {
        f.session!.track!.push = { state: "following", ra_deg: 1, dec_deg: 2, at: f.now };
      }),
    );
    expect(pushed.main?.label).toBe(`Back to ${WORDS}`);
  });

  it("knows the Moon from any other place, and brings it back to the middle", () => {
    const f = on("there", sent(2));
    expect(knownAs(f, f.session!.target)).toBe(MOON);
    expect(knownAs(f, { id: SPOT })).toBe(SPOT);
    const view = lookView(f);
    expect(view.title).toBe("The Moon");
    expect(view.line).toMatch(/^It has moved on by /);
    expect(view.more).toEqual([{ deed: "track.back", label: "Centre it again" }]);
    // A hand has moved it, and the way back is to where it is by now.
    const off = on("there", sent(2), (f) => {
      f.session!.track!.push = { state: "following", ra_deg: 1, dec_deg: 2, at: f.now };
    });
    expect([lookView(off).line, lookView(off).main?.label]).toEqual(["You moved it off the Moon.", "Back to the Moon"]);
    f.session!.track!.state = "keyhole_wait";
    expect(lookView(f).title).toBe("The Moon is passing overhead");
    // Whoever has let go of it finds the way back as from anything else.
    expect(lookView(on("there", sent(2), letGo)).main?.label).toBe("Go to the Moon");
  });

  it("looks at the Moon although the finder is blinded, which would be a branch anywhere else", () => {
    const moon = on("there", sent(0), blind);
    expect(stageNow(moon)).toBe("look");
    expect(lookView(moon).line).toBe("It should be there. The Moon is too bright for the finder to check.");
    // Until it sees stars again, and they are those of another place, where somebody has pushed it since.
    const [p, { ra_deg, dec_deg }] = [moon.session!.pointing!, moon.session!.target!];
    Object.assign(p, { time: moon.now, ra_deg, dec_deg: dec_deg - 1 });
    expect(stageNow(moon)).toBe("look");
    p.dec_deg = dec_deg - 40;
    expect(stageNow(moon)).toBe("move");
    const spot = on("there", SPOT, blind);
    expect(stageNow(spot)).toBe("move");
    expect(moveView(spot).line).toMatch(/Cloud, dew or a tree/);
    // Whatever else went wrong on the way to the Moon is told like anything else.
    const snag = on("there", sent(0), (f) => (blind(f), void (f.session!.goto!.reason = "failed after 5 corrections")));
    expect(moveView(snag).title).toBe("Didn't reach the Moon");
  });

  it("never offers a photograph of the Moon", () => {
    const camera = (id: string, change?: (f: Facts) => void) => {
      const f = on("runEnded", id, (f) => ((f.imaging!.run = undefined), change?.(f)));
      return aimView({ ...f, photos: UNSEEN, aiming: null, trip: null }, null, null);
    };
    const there = camera(sent(0));
    expect([there.title, there.main?.label]).toEqual(["On the Moon", "Another target"]);
    expect(labels(there.more)).toEqual(["Centre it again"]);
    // Let go of, and with nothing for the finder to go by, there is the way back to it.
    const off = camera(sent(0), letGo);
    expect([off.title, off.main?.label]).toEqual(["Not following the Moon", "Go to the Moon"]);
    const lost = camera(sent(0), blind);
    expect([lost.title, lost.main?.label]).toEqual(["The Moon", "Centre it again"]);
    const spot = camera(SPOT);
    expect([spot.title, spot.main?.label]).toEqual(["On this spot", "Photograph this spot"]);
  });

  it("takes a photograph of it for one of its own, not for a panel of something", () => {
    const f = on("runEnded", SPOT, (f) => {
      Object.assign(f.imaging!.run!, { by: "plan", target: { id: SPOT, name: SPOT }, started_at: NOW - 600 });
      Object.assign(f.imaging!.run!.ended!, { reason: "stopped", at: NOW - 60 });
      f.imaging!.run!.subs = { stacked: 40, dropped: {} } as never;
    });
    expect(runName(f, f.imaging!.run!)).toBe("this spot");
    // A panel is of no use by itself, so of that nobody is offered another one.
    const { main, more } = shootView(f);
    expect(labels([main!, ...more])).toContain("Shoot again");
  });

  it("says that one was cut short without its numbers, which its folder has only in part", () => {
    const at = new Date((NOW - 600) * 1000).toISOString().slice(0, 19).replaceAll(":", "-");
    const f = on("runEnded", SPOT, (f) => {
      Object.assign(f.imaging!, { run: null, unfinished_run: `runs/${at}Z-05h33m00-0s--05d03m00s` });
      letGo(f);
    });
    expect(cutOff(f)).toBe("this spot");
    // It is meant to be there still, or it could be any.
    expect(shootView(f).title).toBe("This spot was cut short");
    f.session!.target = null;
    expect(shootView(f).title).toBe("A spot in the sky was cut short");
  });
});
