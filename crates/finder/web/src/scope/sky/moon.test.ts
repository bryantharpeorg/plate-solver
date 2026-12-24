// The Moon as something to point at. An eyepiece shows about a degree of sky, so its place has to be right to a small
// part of that, as seen from where the telescope stands.
import { describe, expect, it } from "vitest";
import { altAz, nightOf, separation, sun, year2000 } from "./astro";
import { lunar } from "./lunar";
import { litWords, moonFrom, theMoon, wasMoon } from "./moon";
import { tonight } from "./tonight";

const at = (iso: string) => Date.parse(iso) / 1000;
const SITE = { lat: 35, lon: -75 };
/** Nine in the evening there, with the Moon full and high. */
const NINE = at("2026-12-24T02:00:00Z");
const HOUR = 3600;

describe("where the Moon is", () => {
  it("is where Meeus works it out to be", () => {
    // Astronomical Algorithms, example 47.a: 1992 April 12, 0h by the even time that the sky keeps.
    const { lon, lat, far } = lunar(at("1992-04-12T00:00:00Z") - 69);
    expect(Math.abs(lon - 133.1627)).toBeLessThan(0.005);
    expect(Math.abs(lat + 3.2291)).toBeLessThan(0.005);
    expect(Math.abs(far - 368409.7)).toBeLessThan(60);
  });

  // Where a total eclipse is at its greatest, the Moon stands right before the Sun. Seen from the middle of the Earth
  // it passes these three by up to 0.85 degrees.
  it.each([
    ["Kentucky in 2017", "2017-08-21T18:25:32Z", 36.97, -87.67],
    ["Mexico in 2024", "2024-04-08T18:17:18Z", 25.29, -104.14],
    ["Iceland in 2026", "2026-08-12T17:45:51Z", 65.22, -25.23],
  ])("covers the Sun over %s", (_, when, lat, lon) => {
    const now = at(when);
    const [m, s] = [moonFrom({ lat, lon }, now), year2000(sun(now), now)];
    expect(separation(m.ra, m.dec, s.ra, s.dec)).toBeLessThan(0.03);
  });
});

describe("the Moon as a target", () => {
  const terms = (now: number) => ({
    site: SITE,
    now,
    night: nightOf(SITE, now),
    minAlt: 15,
    kind: "eyepiece" as const,
    frame: null,
  });
  const height = (t: number) => {
    const { ra, dec } = moonFrom(SITE, t);
    return altAz(ra, dec, SITE, t).alt;
  };

  it("rises and sets by where it is then, not by where it is now", () => {
    // On the list it stands where it is seen from here, and not from the middle of the Earth.
    expect(theMoon(SITE, NINE)).toMatchObject(moonFrom(SITE, NINE));
    // Before sunset, with the Moon to rise soon after and to be up all night.
    const early = tonight([theMoon(SITE, NINE - 5 * HOUR)], terms(NINE - 5 * HOUR))[0]!;
    expect(Math.abs(height(early.from!) - 15)).toBeLessThan(0.2);
    // Its best is when it stands highest.
    expect(height(early.best)).toBeGreaterThan(height(early.best - 900));
    expect(height(early.best)).toBeGreaterThan(height(early.best + 900));
    // A week later half of it is lit, and it comes up late at night.
    const late = tonight([theMoon(SITE, NINE + 7 * 24 * HOUR)], terms(NINE + 7 * 24 * HOUR))[0]!;
    expect(Math.abs(height(late.from!) - 15)).toBeLessThan(0.2);
  });

  it("says how much of it is lit, and where the light comes from", () => {
    expect(litWords(theMoon(SITE, NINE).phase!.lit)).toBe("Full");
    const half = theMoon(SITE, NINE - 7 * 24 * HOUR).phase!;
    expect(litWords(half.lit)).toBe("48% lit");
    // Waxing, its light is on the west side, and waning on the east.
    expect(half.side).toBeGreaterThan(200);
    expect(half.side).toBeLessThan(290);
    const waning = theMoon(SITE, NINE + 7 * 24 * HOUR).phase!;
    expect(waning.side).toBeGreaterThan(70);
    expect(waning.side).toBeLessThan(160);
  });

  it("stands as upright, and is lit from the side, that Meeus works out", () => {
    const { lit, side, north } = theMoon(SITE, Date.parse("1992-04-12T00:00:00Z") / 1000).phase!;
    expect(lit).toBeCloseTo(0.6786, 2);
    expect(Math.abs(side - 285)).toBeLessThan(1);
    // The Moon nods a little, which nobody sees in a drawing this small.
    expect(Math.abs(north - 15.08)).toBeLessThan(2);
  });

  it("is known by the place it stood at earlier in the night", () => {
    expect(wasMoon(moonFrom(SITE, NINE - 3 * HOUR), SITE, NINE)).toBe(true);
    // The place it will come to is another one, for now.
    expect(wasMoon(moonFrom(SITE, NINE + HOUR), SITE, NINE)).toBe(false);
    expect(wasMoon({ ra: 83.8, dec: -5.4 }, SITE, NINE)).toBe(false);
  });
});
