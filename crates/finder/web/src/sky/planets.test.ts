import { describe, expect, it } from "vitest";
import { separation } from "./astro";
import { planets } from "./planets";

const at = (iso: string) => Date.parse(iso) / 1000;
const planet = (id: string, iso: string) => planets(at(iso)).find((p) => p.id === id)!;

describe("the planets", () => {
  it("are where the console points", () => {
    // What a console answered for each planet's name when its clock stood here.
    const CLOCK = 1797998311.64;
    const CONSOLE: Record<string, [number, number]> = {
      Mercury: [265.1076, -24.3576],
      Venus: [223.1221, -13.1483],
      Mars: [160.8599, 11.3024],
      Jupiter: [149.0156, 13.5333],
      Saturn: [8.0429, 0.7599],
      Uranus: [60.1763, 20.4675],
      Neptune: [1.7063, -0.7681],
    };
    const list = planets(CLOCK);
    expect(list.map((p) => p.id)).toEqual(Object.keys(CONSOLE));
    for (const { id, ra, dec } of list) expect(separation(ra, dec, ...CONSOLE[id]!), id).toBeLessThan(0.1);
  });

  it("met in December 2020, a tenth of a degree apart", () => {
    const [jupiter, saturn] = [planet("Jupiter", "2020-12-21T18:00:00Z"), planet("Saturn", "2020-12-21T18:00:00Z")];
    expect(separation(jupiter.ra, jupiter.dec, saturn.ra, saturn.dec)).toBeLessThan(0.3);
  });

  it("make Mars a showpiece only when it is near", () => {
    // Its closest of 2020: 22.6 arcseconds across, magnitude -2.6.
    const near = planet("Mars", "2020-10-06T14:00:00Z");
    expect(near.size[0] * 60).toBeCloseTo(22.6, 0);
    expect(near.mag).toBeCloseTo(-2.6, 0);
    expect(near.look).toBe(3);
    expect(planet("Mars", "2027-12-01T00:00:00Z").look).toBe(1);
  });

  it("dim Saturn when its rings are edge on", () => {
    // Both at opposition, a year and a half after the rings closed and with them wide open.
    const [closed, open] = [planet("Saturn", "2025-09-21T06:00:00Z"), planet("Saturn", "2017-06-15T10:00:00Z")];
    expect(open.mag).toBeCloseTo(0, 0);
    expect(closed.mag! - open.mag!).toBeGreaterThan(0.4);
  });
});
