import { describe, expect, it } from "vitest";
import { altAz, nightOf, sidereal, sun } from "./astro";
import { theMoon } from "./moon";
import { planets } from "./planets";
import { SIGHTS, type Sight } from "./sights";
import { group, pale, tonight, type Tonight } from "./tonight";

const at = (iso: string) => Date.parse(iso) / 1000;
const SITE = { lat: 35, lon: -75 };
/** Nine in the evening there on 22 December 2026, with the Moon nearly full in Taurus. */
const NINE = at("2026-12-23T01:40:00Z");

const rank = (sights: Sight[], now: number, more: Partial<Parameters<typeof tonight>[1]> = {}) =>
  tonight(sights, { site: SITE, now, night: nightOf(SITE, now), minAlt: 15, kind: "eyepiece", frame: null, ...more });
const all = (now: number, more = {}) => rank([...SIGHTS, ...planets(now)], now, more);
const ids = (list: Tonight[]) => list.map((t) => t.id);
const find = (list: Tonight[], id: string) => list.find((t) => t.id === id)!;

/** Something to try the ranking on, so many degrees past the meridian at nine. */
const made = (id: string, past: number, more: Partial<Sight> = {}): Sight => ({
  id,
  name: "",
  kind: "cluster",
  ra: (sidereal(NINE, SITE.lon) - past + 360) % 360,
  dec: 0,
  size: [20, 20],
  pa: null,
  mag: 6,
  look: 3,
  shoot: 3,
  note: "",
  ...more,
});

describe("tonight", () => {
  it("puts the Orion Nebula and the Pleiades near the top by eye on a December evening", () => {
    const top = ids(all(NINE)).slice(0, 5);
    expect(top).toContain("M42");
    expect(top).toContain("M45");
  });

  it("offers the Orion Nebula first to a camera", () => {
    expect(ids(all(NINE, { kind: "camera", frame: [45, 30] }))[0]).toBe("M42");
  });

  it("has let the summer go", () => {
    const list = ids(all(NINE));
    for (const id of ["M8", "M11", "M17", "M20", "M22", "M27", "M57"]) expect(list).not.toContain(id);
    // Hercules is back in the east before dawn.
    expect(group(find(all(NINE), "M13"), NINE)).toBe("later");
  });

  it("never lists what is too low, and says to the minute when a thing is not", () => {
    for (const hour of [0, 2, 5, 8, 11, 12.7]) {
      const now = at("2026-12-22T22:10:00Z") + hour * 3600;
      for (const t of all(now)) {
        const height = (time: number) => altAz(t.ra, t.dec, SITE, time).alt;
        if (group(t, now) === "now") expect(t.alt).toBeGreaterThan(14.99);
        else expect(height(t.from!)).toBeCloseTo(15, 1);
        if (t.until != null) expect(height(t.until)).toBeCloseTo(15, 1);
        expect(t.bestAlt).toBeGreaterThan(14.99);
        expect(t.best).toBeGreaterThanOrEqual(t.from ?? now);
      }
    }
  });

  it("follows the Orion Nebula up to its highest and down again", () => {
    const m42 = find(all(NINE), "M42");
    expect(m42.rising).toBe(true);
    expect(m42.from).toBeNull();
    expect(m42.bestAlt).toBeCloseTo(49.6, 1);
    expect(Math.abs(m42.best - at("2026-12-23T04:28:00Z"))).toBeLessThan(180);
    expect(Math.abs(m42.until! - at("2026-12-23T08:57:00Z"))).toBeLessThan(180);
  });

  it("knows a thing that never sets, and one that is best as the night ends", () => {
    const m81 = find(all(NINE), "M81");
    expect(m81.until).toBeNull();
    const m101 = find(all(NINE), "M101");
    expect(m101.best).toBe(nightOf(SITE, NINE)!.light);
  });

  it("calls nothing up before sunset", () => {
    const afternoon = at("2026-12-22T18:40:00Z");
    const list = all(afternoon);
    expect(list.length).toBeGreaterThan(100);
    expect(list.every((t) => group(t, afternoon) === "later")).toBe(true);
    expect(find(list, "M31").from).toBe(nightOf(SITE, afternoon)!.set);
  });

  it("shows a planet in the dusk, when everything else has to wait for dark", () => {
    const dusk = nightOf(SITE, NINE)!.set + 300;
    const past = sidereal(dusk, SITE.lon) - sidereal(NINE, SITE.lon);
    // Both sink too low half an hour after sunset, well before dark.
    const low = 71.6 - 7.5 - past;
    const list = rank([made("cluster", low), made("planet", low, { kind: "planet" })], dusk);
    expect(ids(list)).toEqual(["planet"]);
  });

  it("puts what is up ahead of what sets within half an hour or has yet to rise", () => {
    // On the equator of the sky, high enough is within 71.6 degrees of the meridian from here.
    const list = rank([made("setting", 67), made("rising", -90), made("high", -10)], NINE);
    expect(ids(list)[0]).toBe("high");
    expect(find(list, "setting").until! - NINE).toBeLessThan(1800);
    expect(find(list, "rising").from! - NINE).toBeGreaterThan(3600);
  });

  it("wants an hour for a camera, where half of one will do by eye", () => {
    const sights = [made("forty minutes", 61.6), made("two hours", 41.6)];
    const [eye, camera] = [rank(sights, NINE), rank(sights, NINE, { kind: "camera" })];
    expect(find(camera, "forty minutes").score).toBeLessThan(find(eye, "forty minutes").score / 2);
    expect(find(camera, "two hours").score).toBe(find(eye, "two hours").score);
  });

  it("makes up for a camera whose frame is not the one the ranks were given for", () => {
    const sights = [made("tiny", 0, { size: [0.3, 0.3] }), made("vast", 0, { size: [300, 200] }), made("fits", 0)];
    const seen = (frame: [number, number] | null) => rank(sights, NINE, { kind: "camera", frame });
    expect(ids(seen([12, 8]))[0]).toBe("tiny");
    expect(ids(seen([300, 200]))[0]).toBe("vast");
    // The ranks speak for themselves at that frame, with none measured yet, and by eye.
    for (const list of [seen([46, 31]), seen(null), rank(sights, NINE)])
      expect(new Set(list.map((t) => t.score)).size).toBe(1);
  });

  it("offers a July evening its great clusters and planetary nebulae", () => {
    const top = ids(all(at("2027-07-06T02:10:00Z"))).slice(0, 8);
    expect(top[0]).toBe("M13");
    for (const id of ["M5", "M11", "M27", "M57"]) expect(top).toContain(id);
  });

  it("offers a camera galaxies in spring, and not the winter's nebulae as they go down", () => {
    const top = ids(all(at("2027-04-07T01:40:00Z"), { kind: "camera", frame: [45, 30] })).slice(0, 10);
    for (const id of ["M51", "M81", "M101"]) expect(top).toContain(id);
    for (const id of ["NGC 2239", "NGC 2174"]) expect(top).not.toContain(id);
  });

  it("holds a bright Moon against galaxies, and against nebulae by eye", () => {
    // All in one place, too far from the Moon for it to be close.
    const sights = (["cluster", "galaxy", "nebula"] as const).map((kind) => made(kind, 60, { kind }));
    const score = (now: number, more = {}) => {
      const list = rank(sights, now, more);
      return Object.fromEntries(list.map((t) => [t.id, t.score]));
    };
    const [eye, camera] = [score(NINE), score(NINE, { kind: "camera" })];
    expect(eye.galaxy).toBeLessThan(0.7 * eye.cluster!);
    expect(eye.nebula).toBe(eye.galaxy);
    expect(camera.galaxy).toBeLessThan(0.7 * camera.cluster!);
    expect(camera.nebula).toBe(camera.cluster);
  });

  it("does not send anyone to the Pleiades with the Moon among them", () => {
    // It stood under four degrees away the night before.
    const m45 = find(all(NINE - 23 * 3600), "M45");
    expect(m45.moon).toBe("close");
    expect(m45.score).toBeLessThan(0.6 * find(all(NINE), "M45").score);
  });

  it("lets a bright Moon drown faint things beside it, and not clusters or the Orion Nebula", () => {
    const list = all(NINE);
    expect(find(list, "M1").moon).toBe("close");
    expect(find(list, "NGC 2024").moon).toBe("close");
    for (const id of ["M45", "M37", "M42", "M33"]) expect(find(list, id).moon).toBeNull();
    // Two weeks earlier the Moon was new.
    expect(find(all(NINE - 14 * 86400), "M1").moon).toBeNull();
  });

  it("puts the Moon before everything else while it is up, and among the rest until it rises", () => {
    const seen = (now: number) => rank([...SIGHTS, ...planets(now), theMoon(SITE, now)], now);
    expect(ids(seen(NINE))[0]).toBe("Moon");
    // A week later it comes up in the small hours.
    const later = NINE + 7 * 86400;
    expect(group(find(seen(later), "Moon"), later)).toBe("later");
    expect(ids(seen(later)).indexOf("Moon")).toBeGreaterThan(5);
  });

  it("leaves out what stands beside the Sun, where the console sends no telescope", () => {
    const dusk = nightOf(SITE, NINE)!.set + 300;
    const { ra, dec } = sun(dusk);
    const beside = (id: string, off: number) => made(id, 0, { kind: "planet", ra: (ra + off) % 360, dec });
    const list = rank([beside("close", 12), beside("clear", 20)], dusk, { minAlt: 2 });
    expect(ids(list)).toEqual(["clear"]);
  });

  it("makes do with the twilight where a summer night never gets dark", () => {
    const north = { lat: 58, lon: 0 };
    const evening = at("2027-06-20T17:40:00Z");
    const night = nightOf(north, evening)!;
    expect(night.dark).toBe(night.light);
    const list = rank(SIGHTS, evening, { site: north, night });
    expect(ids(list)).toContain("M13");
    expect(list.every((t) => t.from != null && t.from >= night.set)).toBe(true);
  });

  it("shows what is up until sunrise once the dark is over", () => {
    const night = nightOf(SITE, NINE)!;
    const dawn = night.light + 600;
    expect([pale(night, NINE), pale(night, dawn)]).toEqual([false, true]);
    const m13 = find(rank(SIGHTS, dawn, { night }), "M13");
    expect([group(m13, dawn), m13.until]).toEqual(["now", null]);
  });

  it("looks twelve hours ahead where there is no night to go by", () => {
    const list = rank([made("later", -120), made("tomorrow", 80)], NINE, { night: null });
    expect(ids(list)).toEqual(["later"]);
  });
});

describe("the list", () => {
  it("has every Messier object once, and a line for each that fits a phone", () => {
    const names = SIGHTS.map((s) => s.id);
    expect(new Set(names).size).toBe(names.length);
    for (let i = 1; i <= 110; i += 1) expect(names).toContain(`M${i}`);
    for (const { id, note, size } of [...SIGHTS, ...planets(NINE)]) {
      expect(note.length, id).toBeGreaterThan(10);
      expect(note.length, id).toBeLessThanOrEqual(62);
      expect(note, id).not.toMatch(/[-–—!]|\.$/);
      expect(size[0], id).toBeGreaterThanOrEqual(size[1]);
    }
  });
});
