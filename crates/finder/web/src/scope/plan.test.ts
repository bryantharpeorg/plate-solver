// Choosing: what is up, how long there is for it, and what can be found by name.
import { describe, expect, it } from "vitest";
import { chooseView, isUp, lengths, lookUp, spoken, suggest, targetView, when, type Choice } from "./plan";
import { SIGHTS } from "./sky/sights";
import { clock } from "./words";

const NOW = 1_797_996_000;
const HOUR = 3600;

const target = (edit: Partial<Choice> = {}): Choice => ({
  id: "M42",
  name: "Orion Nebula",
  kind: "nebula",
  ra: 83.8,
  dec: -5.4,
  size: [85, 60],
  pa: null,
  mag: 4,
  look: 3,
  shoot: 3,
  note: "Wings of light around four close stars, the Trapezium",
  alt: 33,
  az: 135,
  rising: true,
  best: NOW + 3 * HOUR,
  bestAlt: 49,
  from: null,
  until: NOW + 7 * HOUR,
  moon: null,
  score: 1,
  ...edit,
});

describe("a row in the list", () => {
  it("says where it is and when it is best", () => {
    expect(when(target(), NOW)).toMatch(/^33° up, southeast\. Best \d+:\d\d\s[AP]M$/);
    expect(when(target({ best: NOW }), NOW)).toMatch(/^33° up, southeast\. Good until \d+:\d\d\s[AP]M$/);
    expect(when(target({ best: NOW, until: null }), NOW)).toBe("33° up, southeast. Good all night");
  });

  it("says when it comes up, or that it does not", () => {
    const later = target({ from: NOW + 2 * HOUR });
    expect(isUp(later, NOW)).toBe(false);
    expect(when(later, NOW)).toMatch(/^Up at /);
    expect(when(target({ out: true, alt: -5 }), NOW)).toBe("Too low tonight");
    expect(when(target({ out: true, alt: 4, az: 170 }), NOW)).toBe("Too low tonight");
    // It was up, and has gone down since.
    expect(when(target({ out: true, alt: 10.2, az: 262 }), NOW)).toBe("Too low now, 10° up in the west");
  });
});

describe("how long", () => {
  const labels = (t: Choice) => lengths(t, NOW, NOW + 9 * HOUR).map((o) => o.label);

  it("offers the usual lengths that fit, and as long as it is up", () => {
    expect(labels(target())).toEqual(["5 min", "1 h", "2 h", "Until it's low"]);
    expect(labels(target({ until: null }))).toEqual(["5 min", "1 h", "2 h", "All night"]);
    expect(labels(target({ until: NOW + 80 * 60 }))).toEqual(["5 min", "1 h", "Until it's low"]);
    expect(labels(target({ from: NOW + HOUR }))).toEqual([]);
  });

  it("starts from the length used last, else the longest usual one", () => {
    const all = lengths(target(), NOW, NOW + 9 * HOUR);
    expect(suggest(all, undefined)?.label).toBe("2 h");
    expect(suggest(all, 300)?.label).toBe("5 min");
    expect(suggest(all, null)?.label).toBe("Until it's low");
    // Two hours no longer fit.
    expect(suggest(lengths(target({ until: NOW + 80 * 60 }), NOW, NOW), 7200)?.label).toBe("1 h");
  });

  it("goes on until an hour that somebody typed, or until it is low where that is sooner", () => {
    const last = (typed: number | null, t = target()) => lengths(t, NOW, NOW + 9 * HOUR, typed).at(-1)!;
    expect(last(NOW + 2 * HOUR)).toMatchObject({ seconds: null, label: "Until", ends: NOW + 2 * HOUR });
    expect(last(NOW + 8 * HOUR)).toMatchObject({ label: "Until it's low", ends: NOW + 7 * HOUR });
    expect(last(NOW + 10 * HOUR, target({ until: null }))).toMatchObject({ label: "All night", ends: NOW + 9 * HOUR });
    // It has gone by meanwhile.
    expect(last(NOW - 60)).toMatchObject({ label: "Until it's low", ends: NOW + 7 * HOUR });
  });

  it("is said in the middle of a sentence too", () => {
    const said = lengths(target(), NOW, NOW + 9 * HOUR).map(spoken);
    expect(said).toEqual(["5 min", "1 h", "2 h", "until it's low"]);
    const typed = lengths(target(), NOW, NOW + 9 * HOUR, NOW + 2 * HOUR).at(-1)!;
    expect(spoken(typed)).toBe(`until ${clock(NOW + 2 * HOUR)}`);
  });
});

describe("a target's page", () => {
  const options = lengths(target(), NOW, NOW + 9 * HOUR);

  it("says what matters before the shutter opens", () => {
    const v = targetView(target({ moon: "close" }), options[0], [45, 30]);
    expect(v).toMatchObject({ title: "Orion Nebula", tag: "M42", main: { label: "Photograph M42" } });
    expect(v.line).toMatch(/Bigger than the camera's frame\. The Moon is close/);
  });

  it("offers another when it is not up", () => {
    const v = targetView(target({ from: NOW + HOUR }), undefined, null);
    expect(v.line).toMatch(/^Not up yet\./);
    expect(v.main).toEqual({ deed: "go.choose", label: "Another target" });
  });

  it("goes to the target on an eyepiece night, and opens its page on a camera night", () => {
    expect(chooseView(target(), NOW, false).main?.label).toBe("Go to M42");
    expect(chooseView(target(), NOW, true).main?.label).toBe("Choose M42");
    // Nothing leads to a page with nothing to do on it.
    expect(chooseView(target({ out: true }), NOW, false).main).toBeUndefined();
    expect(chooseView(target({ out: true }), NOW, true).main).toBeUndefined();
    expect(chooseView(null, NOW, false).title).toBe("Nothing good is up yet");
  });
});

describe("looking something up", () => {
  const first = (q: string) => lookUp(q, SIGHTS)[0]?.id;

  it.each([
    ["heart nebula", "IC 1805"],
    ["Pacman", "NGC 281"],
    ["pinwheel", "M101"],
    ["m4", "M4"],
    ["M 42", "M42"],
    ["7331", "NGC 7331"],
    ["androm", "M31"],
    ["thors helmet", "NGC 2359"],
  ])("%s", (query, id) => expect(first(query)).toBe(id));

  it("keeps the rest behind the one that is meant", () => {
    const found = lookUp("m4", SIGHTS).map((t) => t.id);
    expect(found.slice(0, 1)).toEqual(["M4"]);
    expect(found).toContain("M42");
    expect(found).not.toContain("M14");
  });

  it("finds nothing for nothing", () => {
    expect(lookUp(" ", SIGHTS)).toEqual([]);
    expect(lookUp("zzz", SIGHTS)).toEqual([]);
  });
});
