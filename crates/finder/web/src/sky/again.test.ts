// When something that is out for tonight can be looked at again. The evening is in late December, at 35° north.
import { describe, expect, it } from "vitest";
import { upAgain } from "./again";
import { altAz, nightOf, type Place } from "./astro";
import { moonFrom } from "./moon";
import { planets } from "./planets";
import { SIGHTS } from "./sights";
import { nearSun } from "./tonight";

const NOW = Date.parse("2026-12-24T02:00:00Z") / 1000;
const SITE = { lat: 35, lon: -75 };
const AT = { site: SITE, now: NOW, minAlt: 15 };
const day = (unix: number) => new Date(unix * 1000).toISOString().slice(0, 10);
const height = ({ ra, dec }: Place, t: number) => altAz(ra, dec, SITE, t).alt;

describe("up again", () => {
  it("finds the summer's nebula before dawn in February, once the Sun has moved on", () => {
    const m8 = SIGHTS.find((s) => s.id === "M8")!;
    const { from, late } = upAgain(m8.kind, () => m8, AT)!;
    expect(day(from)).toMatch(/^2027-02-/);
    expect(late).toBe(true);
    expect(height(m8, from)).toBeCloseTo(15, 0);
    expect(nearSun(m8, NOW)).toBe(true);
    expect(nearSun(m8, from)).toBe(false);
  });

  it("finds what went down an hour ago the next evening", () => {
    // At the end of dusk it stands in the west, and it sinks too low within two hours of that.
    const place = { ra: 320, dec: 20 };
    const { from, late } = upAgain("cluster", () => place, AT)!;
    expect(day(from)).toBe("2026-12-24");
    expect(from - NOW).toBeGreaterThan(12 * 3600);
    expect(late).toBe(false);
    // Its light is lost in the dusk. A planet's isn't.
    const night = nightOf(SITE, from)!;
    expect(from).toBeCloseTo(night.dark, 0);
    expect(upAgain("planet", () => place, AT)!.from).toBeCloseTo(night.set, 0);
  });

  it("follows the Moon and the planets to where they are by then", () => {
    // Around New Year the Moon comes up late. In the middle of January it is an evening Moon again.
    const later = { ...AT, now: Date.parse("2027-01-08T00:00:00Z") / 1000 };
    const moon = upAgain("moon", (t) => moonFrom(SITE, t), later)!;
    expect(moon.from - later.now).toBeLessThan(5 * 86400);
    expect(height(moonFrom(SITE, moon.from), moon.from)).toBeGreaterThan(14);
    const mercury = (t: number) => planets(t).find((p) => p.id === "Mercury")!;
    expect(nearSun(mercury(NOW), NOW)).toBe(true);
    const back = upAgain("planet", mercury, AT)!;
    expect(nearSun(mercury(back.from), back.from)).toBe(false);
    expect(height(mercury(back.from), back.from)).toBeGreaterThan(14.9);
    // Where the telescope may point lower than that, it is the Sun that Mercury has to get away from first.
    const low = upAgain("planet", mercury, { ...AT, minAlt: 3 })!;
    expect(nearSun(mercury(low.from), low.from)).toBe(false);
  });

  it("has no answer for what never climbs that high", () => {
    expect(upAgain("star", () => ({ ra: 100, dec: -50 }), AT)).toBeNull();
  });
});
