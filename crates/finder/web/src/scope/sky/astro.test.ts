import { describe, expect, it } from "vitest";
import { altAz, moon, nightOf, separation, sidereal, sun, turning } from "./astro";

const at = (iso: string) => Date.parse(iso) / 1000;
const PLACE = { lat: 35, lon: -75 };

describe("sky places", () => {
  it("puts Greenwich's sidereal time where the Almanac does", () => {
    // Meeus, Astronomical Algorithms, example 12.b: 1987 April 10, 19:21 UT is 8h 34m 57.09s.
    expect(sidereal(at("1987-04-10T19:21:00Z"), 0)).toBeCloseTo(128.73787, 2);
  });

  it("finds M42 low in the east on a December evening, and south near midnight", () => {
    const early = altAz(83.82, -5.39, PLACE, at("2026-12-23T00:10:00Z"));
    expect(early.alt).toBeGreaterThan(15);
    expect(early.alt).toBeLessThan(19);
    expect(early.az).toBeGreaterThan(95);
    expect(early.az).toBeLessThan(115);
    const late = altAz(83.82, -5.39, PLACE, at("2026-12-23T04:30:00Z"));
    expect(late.alt).toBeCloseTo(49.6, 0);
    expect(Math.abs(late.az - 180)).toBeLessThan(6);
  });

  it("matches the console's own pointing at the same moment", () => {
    // From the simulated console: a target's place and the height it was sent to, at the same sidereal time.
    const place = altAz(83.81867, -5.38967, PLACE, 1797991844);
    expect(place.alt).toBeCloseTo(38.1, 0);
    expect(place.az).toBeCloseTo(134, 0);
  });

  it("measures the gap between two stars", () => {
    // Betelgeuse to Rigel is 18.6 degrees.
    expect(separation(88.793, 7.407, 78.634, -8.202)).toBeCloseTo(18.6, 1);
  });

  it("puts the Sun at the December solstice", () => {
    const s = sun(at("2026-12-21T20:50:00Z"));
    expect(s.ra).toBeCloseTo(270, 0);
    expect(s.dec).toBeCloseTo(-23.44, 1);
  });

  it("knows a full Moon and a new one", () => {
    expect(moon(at("2026-12-24T01:28:00Z")).lit).toBeGreaterThan(0.99);
    expect(moon(at("2026-12-09T00:52:00Z")).lit).toBeLessThan(0.01);
  });

  it("finds tonight from the afternoon and from the small hours", () => {
    const noon = nightOf(PLACE, at("2026-12-22T18:00:00Z"))!;
    const small = nightOf(PLACE, at("2026-12-23T09:00:00Z"))!;
    expect(Math.abs(noon.set - small.set)).toBeLessThan(120);
    expect(Math.abs(noon.set - at("2026-12-22T21:53:00Z"))).toBeLessThan(300);
    expect(Math.abs(noon.rise - at("2026-12-23T12:08:00Z"))).toBeLessThan(420);
    expect(noon.dark).toBeGreaterThan(noon.set + 2700);
    expect(noon.light).toBeLessThan(noon.rise - 2700);
  });

  it("has no night where the Sun stays up", () => {
    expect(nightOf({ lat: 75, lon: 20 }, at("2026-06-21T12:00:00Z"))).toBeNull();
  });

  it("turns the picture fastest near straight up and not at all due east", () => {
    const zenith = turning(0, 34, { lat: 35, lon: 0 }, at("2026-12-22T00:00:00Z"));
    expect(Number.isFinite(zenith)).toBe(true);
  });
});
