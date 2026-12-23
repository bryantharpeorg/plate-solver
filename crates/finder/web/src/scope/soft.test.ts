// Turning the finder camera's focuser while its stars are too soft for the console to find: the words, tried on
// somebody who does what they say, and the line of widths they go by.
import { describe, expect, it } from "vitest";
import type { FinderFocus, LiveReport } from "../api";
import { finderFocusView, type Facts } from "./guide";
import { between, byConsole, byPicture, measured, softest, unfit, UNTURNED, type Turned } from "./soft";

/** A run in which the console finds nothing to measure. */
const run = (edit: Partial<FinderFocus> = {}): FinderFocus =>
  ({
    state: "running",
    since: 5,
    readings: 20,
    cadence_ms: 1000,
    last: { detected: 0, stars: 0 },
    found: false,
    history: Array(20).fill(null),
    ...edit,
  }) as FinderFocus;

const facts = (finderTurned: Turned, { matched = null as number | null, ...more } = {}): Facts =>
  ({
    online: true,
    now: 100,
    finderTurned,
    live: { time: 100, stars: 0, report: { status: "too_few" } } as unknown as LiveReport,
    matched,
    ...more,
  }) as Facts;

/** Evenly from one width down to another, in steps of a twentieth. */
const down = (from: number, to: number) => {
  const widths = [];
  for (let v = from; v > to; v *= 0.95) widths.push(v);
  return widths;
};

/** The same luck every time, so that a test that passes goes on passing. */
function dice(seed: number) {
  let s = seed;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

/** The width of this lens's stars when they are as small as it makes them. */
const SHARPEST = 2.9;

/**
 * A hand that starts so far `at` one side, and turns as it is told a second after it is. Without a `way` it rests. It
 * cannot know which side it is on, so it turns round whenever it is told anything new that says so.
 */
function turning(o: {
  cadence_ms: number;
  swing: number;
  missed: number;
  at: number;
  way: number;
  roll: () => number;
  /** How many times as fast as somebody who takes care. */
  fast?: number;
}) {
  let [at, way, turned, title, order] = [o.at, o.way, UNTURNED, "", ""];
  const [s, titles, heard, settled] = [o.cadence_ms / 1000, [] as string[], [] as [number, string][], [] as number[]];
  let held: number[] = [];
  let history: (number | null)[] = [];
  const width = () => SHARPEST * Math.hypot(1, at / 1.2);
  for (let i = 1, still = 0; i * s < 180 && still < 3; i += 1) {
    const luck = Math.sqrt(-2 * Math.log(o.roll())) * Math.cos(2 * Math.PI * o.roll());
    history = [...history, o.roll() < o.missed ? null : width() * Math.exp(o.swing * luck)].slice(-120);
    // The console settles on a width once three frames in a row are within 15 percent, and begins again where not.
    const [now, mid] = [history.at(-1), [...held].sort((a, b) => a - b)[held.length >> 1]];
    if (now != null) held = mid != null && Math.abs(now / mid - 1) > 0.15 ? [] : [...held, now].slice(-3);
    if (held.length === 3) settled.push([...held].sort((a, b) => a - b)[1]!);
    const aid = run({
      readings: i,
      cadence_ms: o.cadence_ms,
      history,
      ...(settled.length > 0 && { best: Math.min(...settled) }),
      ...(held.length > 0 && { median: { value: held.at(-1)!, readings: held.length } }),
    });
    // The page asks every 0.7 seconds.
    if (s > 0.7 || i % 3 === 0) {
      turned = byConsole(turned, aid);
      title = finderFocusView(facts(byPicture(turned, i, null, 14, true), { matched: 100 }), aid).title;
      titles.push(title);
      // Another number in it is no other order.
      const said = title.replace(/[\d.]+/, "#");
      if (said !== order) heard.push([i * s + 1, said]);
      order = said;
    }
    while (heard[0] != null && heard[0][0] <= i * s) {
      const [, told] = heard.shift()!;
      if (/^(Turn the other way|Back to|Turn back again)/.test(told)) way = -way;
    }
    still = title === "In focus" ? still + s : 0;
    if (still === 0 && title !== "Hold still") at += way * (o.fast ?? 1) * Math.max(0.12, 0.06 * Math.abs(at)) * s;
  }
  return { title, titles, width: width() };
}

/** What the pictures showed, one after the other, and how many stars the console found meanwhile. */
const pictures = (...widths: (number | null)[]) => among(0, ...widths);
const among = (stars: number, ...widths: (number | null)[]) =>
  widths.reduce<Turned>((was, width, i) => byPicture(was, i + 1, width, stars, false), byConsole(UNTURNED, run()));

const told = (turned: Turned, more = {}) => finderFocusView(facts(turned, more), run());

describe("the words", () => {
  it("lead somebody who follows them from any side to where the console can measure", () => {
    const shake = [0.02, -0.05, 0.04, 0, -0.03, 0.05, -0.04, 0.01];
    for (const start of [-70, -30, -14, 14, 30, 70])
      for (const first of [1, -1]) {
        let [at, way, seen] = [start, first, pictures()];
        const titles: string[] = [];
        for (let i = 0; i < 40 && Math.abs(at) > 3.5; i += 1) {
          const width = 2.4 * Math.hypot(1.2, at) * (1 + shake[i % shake.length]!);
          seen = byPicture(seen, i + 1, width, 0, false);
          const { title } = told(seen);
          titles.push(title);
          if (title === "Turn the other way") way = -way;
          at += way * Math.max(1.5, 0.25 * Math.abs(at));
        }
        expect(Math.abs(at), titles.join(", ")).toBeLessThanOrEqual(3.5);
        // Told to turn round once at most: when they had begun the wrong way.
        const round = titles.filter((t) => t === "Turn the other way").length;
        expect(round, titles.join(", ")).toBe(Math.sign(start) === first ? 1 : 0);
      }
  });

  it("wait for a picture where the console matches the stars and can't measure them", () => {
    const say = (matched: number) => finderFocusView(facts(UNTURNED, { matched }), run()).title;
    expect([say(100), say(93), say(80)]).toEqual(["Hold still", "Hold still", "Finding a star"]);
  });

  it("do not take a hand that rests for a turn", () => {
    expect(told(pictures(154, 152, 151, 145, 162)).title).toBe("Make the star smaller");
    expect(told(pictures(80, 60, 61, 59, 60)).title).toBe("Make the star smaller");
  });

  it("say how far there is still to go", () => {
    expect(told(pictures(120, 90)).line).toBe("Getting smaller, still a long way out.");
    expect(told(pictures(30, 22)).line).toBe("Getting smaller. Not far now.");
    // As soon as it matches the stars the finder does its work, and whoever has had enough may stop.
    const enough = told(among(12, 22, 14), { matched: 99 });
    expect(enough.line).toBe("It can match the stars now. Smaller is better still.");
    expect(enough.main?.label).toBe("Done");
    expect(told(among(12, 22, 14), { matched: 90 }).main).toBeUndefined();
  });

  it("say what to do where there is no star to go by", () => {
    expect(told(UNTURNED).title).toBe("Finding a star");
    expect(told(pictures(null)).title).toBe("Point at a bright star");
    // One picture without it is a gust or a passing cloud.
    expect(told(pictures(60, 45, null)).title).toBe("Keep going");
    expect(told(pictures(60, 45, null, null))).toMatchObject({ title: "Star lost", tone: "warn" });
    // It has not gone, it has grown sharp: there are only too few of them.
    expect(told(pictures(20, 11, null, null)).title).toBe("Point at more stars");
    const few = among(4, null, null);
    expect(told(few).title).toBe("Point at more stars");
    // Thin cloud takes them away and gives them back: it stays with what it said for a while.
    const cloud = byPicture(byPicture(few, 3, null, 0, false), 4, null, 1, false);
    expect(told(cloud).title).toBe("Point at more stars");
    expect(told(byPicture(cloud, 5, null, 0, false)).title).toBe("Point at a bright star");
    expect(told(among(9, null, null), { matched: 100 })).toMatchObject({
      title: "Sharp enough",
      main: { deed: "finder.finish", label: "Done" },
    });
  });

  it("give way to what the console measures, and wait a moment for it", () => {
    const f = facts(among(20, 22, 14), { matched: 100 });
    expect(finderFocusView(f, run({ readings: 2, history: [null, null] }))).toMatchObject({
      title: "Hold still",
      line: "Measuring the stars.",
    });
    const measures = run({ history: [null, 8.6, null, 8.4, 8.2] });
    // It came in from 14 px, so nothing else is said in between.
    expect(finderFocusView(f, measures)).toMatchObject({
      title: "Keep going",
      line: "Getting smaller. Best so far 8.4 px.",
    });
    // Whoever turns so fast that the console settles on no best may be through and out again meanwhile.
    const fast = [9.6, 7.4, 5.7, 4.4, 3.4, 3, 3.4, 4.4, 5.7, 7.4];
    let turned = f.finderTurned!;
    const said = fast.map((_, i) => {
      const aid = run({ readings: 21 + i, history: fast.slice(0, i + 1) });
      turned = byConsole(turned, aid);
      return finderFocusView({ ...f, finderTurned: turned }, aid).title;
    });
    expect([said[0], said[5], said.at(-1)]).toEqual(["Keep going", "Keep going", "Back to 3.4 px"]);
  });

  it("lead on to where it is as sharp as it gets, in steady air and in bad", () => {
    // How often a frame comes, how much its width swings, and how many of the frames are missed.
    for (const [cadence_ms, swing, missed] of [
      [250, 0.004, 0],
      [1000, 0.03, 0.05],
      [1720, 0.09, 0.27],
    ] as const) {
      const [roll, reached] = [dice(11), [] as number[]];
      for (let i = 0; i < 24; i += 1) {
        const hand = turning({ cadence_ms, swing, missed, at: [2.5, 4, 5.5][i % 3]!, way: i % 2 ? 1 : -1, roll });
        if (hand.title === "In focus") reached.push(hand.width / SHARPEST);
      }
      expect(reached.length, `${cadence_ms} ms`).toBeGreaterThan(20);
      expect(reached.filter((w) => w < 1.3).length / reached.length, `${cadence_ms} ms`).toBeGreaterThan(0.9);
    }
  });

  it("lead on somebody who turns so fast that the console never settles", () => {
    for (const [cadence_ms, swing, missed] of [
      [1000, 0.03, 0.05],
      [1720, 0.09, 0.27],
    ] as const) {
      const [roll, reached] = [dice(23), [] as number[]];
      for (let i = 0; i < 24; i += 1) {
        const at = [3, 5, 7][i % 3]!;
        const hand = turning({ cadence_ms, swing, missed, at, way: i % 2 ? 1 : -1, roll, fast: 4 });
        if (hand.title === "In focus") reached.push(hand.width / SHARPEST);
      }
      expect(reached.length, `${cadence_ms} ms`).toBeGreaterThan(20);
    }
  });

  it("go by the picture as soon as somebody turns it far out again, and not for a cloud", () => {
    const sharp = [...down(9, 3), 3, 3.4, 3.7, 3.8, 3.6, 3.3, 3.1, 3, 3, 3];
    const seen = { frame_id: 1, state: "reading", stars: 12, detected: 20 } as const;
    let turned = UNTURNED;
    sharp.forEach((_, i) => {
      const history = sharp.slice(0, i + 1);
      turned = byConsole(turned, run({ readings: i + 1, history, best: 3, last: seen }));
    });
    expect(finderFocusView(facts(turned, { matched: 99 }), run({ history: sharp, best: 3, last: seen })).title).toBe(
      "In focus",
    );
    const gone = run({
      readings: sharp.length + 4,
      history: [...sharp, null, null, null, null],
      best: 3,
      last: { frame_id: 2, state: "too_few_stars", stars: 0, detected: 0 },
    });
    const after = (width: number | null) => byPicture(byConsole(turned, gone), 9, width, 0, false);
    expect(finderFocusView(facts(after(60), { matched: 90 }), gone).title).toBe("Make the star smaller");
    expect(finderFocusView(facts(after(null), { matched: 90 }), gone).title).toBe("In focus");
  });

  it("say nothing of a way while nobody turns, whatever the air does", () => {
    const roll = dice(3);
    const said: Record<string, number> = {};
    for (let i = 0; i < 20; i += 1) {
      const { titles } = turning({ cadence_ms: 1720, swing: 0.09, missed: 0.27, at: 2, way: 0, roll });
      for (const t of titles) said[t] = (said[t] ?? 0) + 1;
    }
    const all = Object.values(said).reduce((a, b) => a + b, 0);
    expect((said["Turn the other way"] ?? 0) / all).toBeLessThan(0.08);
    expect((said["In focus"] ?? 0) / all).toBeLessThan(0.15);
  });

  /** What is said one after the other as the console measures these. One in brackets was too wide, and is from a picture. */
  const heard = (...widths: (number | [number])[]) => {
    let turned = UNTURNED;
    const history: number[] = [];
    const words = widths.map((width, i) => {
      if (typeof width !== "number") turned = byPicture(turned, i, width[0], 0, false, 30);
      else history.push(width);
      const best = Math.min(...history);
      const aid = run({ readings: history.length, history: typeof width === "number" ? [...history] : [null], best });
      turned = byConsole(turned, aid);
      const { title, line } = finderFocusView(facts(turned), aid);
      return (title === "Keep going" ? `${title}: ${line}` : title).replace(/[\d.]+ px/, "# px");
    });
    return words.filter((said, i) => said !== words[i - 1]);
  };
  const [inwards, past] = [
    [9, 8, 7, 6, 5, 4, 3.4, 3.1, 3, 3],
    [3.1, 3.3, 3.6, 4, 4.5, 5, 5.5],
  ];

  it("ask for one turn once, on the way through the sharpest point and back to it", () => {
    const there = [
      "Turn the finder's focuser slowly",
      "Keep going: Getting smaller. Best so far # px.",
      "Keep going: Slowly, until it starts to grow again.",
    ];
    expect(heard(...inwards, ...past)).toEqual([...there, "Back to # px"]);
    expect(heard(...inwards, ...past, 5.6, 5.2, 4.7, 4.3, 3.8, 3.3, 3, 3, 3)).toEqual([
      ...there,
      "Back to # px",
      "Keep going: Slowly, back to # px.",
      "In focus",
    ]);
    // Too quick a hand is past it once more before a frame has shown it.
    expect(heard(...inwards, ...past, 5.6, 5.2, 4.7, 4.3, 4.2, 4.9, 5.6, 6.3).at(-1)).toBe("Turn back again");
  });

  it("do not take back an order to turn, though a hand that turns in steps moves the limits it went by", () => {
    const steps = [5.05, 4.33, 3.69, 3.2, 2.93, 2.94, 3.23, 3.73, 4.37].flatMap((v) => [v, v]);
    expect(heard(...steps, 5.1).filter((said) => said.startsWith("Back to"))).toHaveLength(1);
  });

  it("ask once more where the star plainly goes on growing", () => {
    const away = [6, 6.6, 7.2, 8, 8.8, 9.6, 10.5];
    expect(heard(...inwards, ...past, ...away).slice(-2)).toEqual(["Back to # px", "Turn the other way"]);
    expect(heard(...inwards, ...past, ...away, 9.4, 8.2, 7.2, 6).slice(-2)).toEqual([
      "Turn the other way",
      "Keep going: Slowly, back to # px.",
    ]);
    const further = [11.4, 12.5, 13.6, 15, 16.4, 18, 19.6, 21.5, 23.5];
    expect(heard(...inwards, ...past, ...away, ...further).slice(-2)).toEqual(["Turn the other way", "Back to # px"]);
    // Frames that miss the star say nothing of it.
    const history = [...inwards, ...past];
    let turned = byConsole(UNTURNED, run({ readings: 17, history, best: 3 }));
    for (let i = 1; i <= 12; i += 1) turned = byConsole(turned, run({ readings: 17 + i, history: [...history, null] }));
    expect(turned.told.length).toBeLessThan(3);
  });

  it("ask for no turn that a picture has already seen, once the console can measure the star again", () => {
    // Too wide just after it was told to turn, and in again.
    const begun = heard(6, 6.6, 7.3, 8.1, 9, 10, [13], 10.5, 9.4, 8.3, 7.2);
    expect(begun.filter((said) => said === "Turn the other way")).toHaveLength(1);
    // Far out on the other side, where the pictures send it back. The second time it was on its way back before.
    const out: [number][] = [[14], [19], [15]];
    for (const before of [inwards, [...inwards, ...past, 4.9, 4.4, 3.9]])
      expect(heard(...before, ...out, 11, 9.8, 8.6, 7.4).slice(-3)).toEqual([
        "Turn the other way",
        "Keep going: Getting smaller. Not far now.",
        "Keep going: Slowly, back to # px.",
      ]);
  });

  /** The console measures these, one a second, and then finds no more stars at all. Another picture comes every five seconds. */
  const lost = (...widths: number[]) => {
    let turned = UNTURNED;
    const answer = (i: number) => {
      const history = [...widths.slice(0, i), ...Array(Math.max(0, i - widths.length)).fill(null)];
      const stars = i > widths.length ? 0 : 12;
      const last = { frame_id: i, state: stars > 0 ? "reading" : "too_few_stars", stars, detected: stars } as const;
      const aid = run({ readings: i, history, best: Math.min(...widths), last });
      turned = byConsole(turned, aid);
      return aid;
    };
    // The pictures so far were of stars too small to be read from them.
    widths.forEach((_, i) => {
      answer(i + 1);
      if (i % 5 === 0) turned = byPicture(turned, i, null, 12, true);
    });
    const says = (i: number, matched: number) => {
      const aid = answer(widths.length + i);
      return finderFocusView(facts(turned, { matched }), aid);
    };
    let picture = 99;
    const shows = (width: number | null, measures = false) =>
      (turned = byPicture(turned, (picture += 1), width, 0, measures));
    return { says, shows };
  };
  const [sharp, wide] = [
    [9, 7.4, 6, 4.8, 3.8, 3.2, 3, 3, 3, 3],
    [3.3, 3.9, 4.7, 5.6, 6.7, 8, 9.5, 11],
  ];
  const home = [...sharp, ...past, ...[...past].reverse(), 3, 3, 3];

  it("notice a quick hand before the console loses the stars, also where the air is bad", () => {
    const shaky = [9, 7.1, 6.3, 4.9, 3.9, 3.1, 3.2, 2.9, 3.15, 2.95, 3.2, 3, 3.1];
    expect(heard(...shaky).at(-1)).toMatch(/^Keep going/);
    expect(heard(...shaky, 5.3, 9.4).at(-1)).toBe("Back to # px");
    // A knock does that to one frame.
    expect(heard(...shaky, 9.4, 3.1, 3)).toEqual(heard(...shaky));
  });

  it("go on asking for the way back until a picture shows how far out it is", () => {
    const { says, shows } = lost(...sharp, ...wide);
    const back = { title: "Back to 3.0 px", line: "You've gone past the sharpest point.", main: { label: "Done" } };
    expect(says(1, 100)).toMatchObject(back);
    // Four frames without a star, though it matched them a moment ago, and then no longer.
    expect(says(4, 98)).toMatchObject(back);
    expect(says(5, 96)).toMatchObject(back);
    shows(14);
    expect(says(6, 95)).toMatchObject({ title: "Make the star smaller", more: [{ label: "Stop focusing" }] });
  });

  it("ask for it no longer once no picture shows a star either", () => {
    const { says, shows } = lost(...sharp, ...wide);
    shows(null);
    expect(says(9, 100).title).toBe("Back to 3.0 px");
    expect(says(10, 100).title).toBe("Sharp enough");
    expect(says(11, 90)).toMatchObject({ title: "Star lost", more: [{ label: "Stop focusing" }] });
    // It is the same with whatever else was said last.
    const still = lost(...sharp, 3.1, 3, 3.1);
    expect(still.says(9, 100)).toMatchObject({ title: "Keep going", line: "Getting smaller. Best so far 3.0 px." });
    expect(still.says(10, 100).title).toBe("Sharp enough");
  });

  it("send nobody to other stars for one that has grown too faint to show", () => {
    // It was small, but on its way out. On its way in it is sharp by now.
    for (const stars of [0, 4]) expect(told(among(stars, 8, 10, 13, null, null)).title).toBe("Star lost");
    expect(told(pictures(17, 13, 10, null, null)).title).toBe("Point at more stars");
    // One picture tells no way, and what the console found while they were wide does not make them sharp.
    expect(told(pictures(10, null, null)).title).toBe("Star lost");
    const wide = byPicture(pictures(), 1, 20, 9, false);
    expect(told(byPicture(byPicture(wide, 2, null, 0, false), 3, null, 0, false)).title).toBe("Star lost");
    // One that it has measured here, on its way in, it would measure still.
    expect(lost(9, 8, 7, 6.2).says(10, 90).title).toBe("Star lost");
  });

  it("send somebody back who was in focus and is far out of it within a frame or two", () => {
    const { says } = lost(...home, 6.5);
    expect(says(0, 100).title).toBe("In focus");
    expect(says(4, 100)).toMatchObject({ title: "Back to 3.0 px", main: { label: "Done" } });
    // Also past it once more on the way back.
    const again = lost(...sharp, ...wide, 9, 7, 5.5, 4.4, 3.4, 7.5);
    expect(again.says(0, 100)).toMatchObject({ title: "Keep going", line: "Slowly, back to 3.0 px." });
    expect(again.says(4, 100).title).toBe("Turn back again");
    // Whoever has just been told to turn is not told to once more in other words.
    const told = lost(...sharp, ...past, 6, 6.6, 7.2, 8, 8.8, 9.6, 10.5, 17);
    for (const i of [0, 4]) expect(told.says(i, 100).title).toBe("Turn the other way");
  });

  it("do not call it in focus again once a picture has shown it far out", () => {
    const { says, shows } = lost(...home);
    expect(says(1, 100).title).toBe("In focus");
    // The picture comes while the console still goes by the frames before.
    shows(40, true);
    expect(says(4, 90).title).toBe("Make the star smaller");
    // Then it is too faint to show at all.
    for (const i of [5, 6]) [says(i, 90), shows(null)];
    expect(says(7, 90).title).toBe("Star lost");
  });

  it("leave it in focus when a cloud comes, though a sharp star that is blown out looks wide in the pictures", () => {
    const { says, shows } = lost(...home);
    expect(says(1, 100).title).toBe("In focus");
    shows(11.5, true);
    for (const i of [2, 4, 6]) expect(says(i, 90).title).toBe("In focus");
    shows(null);
    expect(says(9, 90).title).toBe("In focus");
    shows(null);
    expect(says(14, 90).title).toBe("In focus");
  });

  it("do not say it comes in because it was wider still before it was sharp", () => {
    const through: (number | [number])[] = [[40], [30], [20], 11, 8, 5.5, 3.8, 3, 3.6, 5.2, 8];
    expect(heard(...through, [17]).at(-1)).toBe("Make the star smaller");
    expect(heard(...through, [17], [23]).at(-1)).toBe("Turn the other way");
    // But it does where the console has only just reached it.
    expect(heard([40], [30], [20], 11.8, 11.5, [11]).at(-1)).toBe("Keep going: Getting smaller. Not far now.");
  });

  it("do not call it sharp on its way in, though the hand wavers", () => {
    const seen = [9, 8, 7, 6, 5.5, 5.3, 6, 6.8, 7, 6.6, 6, 5.4, 5, 4.6, 4.2, 3.9, 3.6, 3.3, 3];
    let turned = UNTURNED;
    seen.forEach((_, i) => {
      const history = seen.slice(0, i + 1);
      const aid = run({
        readings: i + 1,
        history,
        median: { value: seen[i]!, readings: 3 },
        best: Math.min(...history),
      });
      turned = byConsole(turned, aid);
      if (i > 11) expect(finderFocusView(facts(turned), aid).title, `${seen[i]} px`).not.toBe("In focus");
    });
  });

  it("ask for a still hand while the exposure is set afresh", () => {
    const f = (relit: "shorter" | "longer") => finderFocusView({ ...facts(pictures(20)), relit }, run());
    expect(f("shorter")).toMatchObject({ title: "Hold still", tone: "busy", main: { label: "Done" } });
    expect(f("longer")).toMatchObject({ title: "Hold still", tone: "busy", more: [{ label: "Stop focusing" }] });
  });
});

describe("the line of widths", () => {
  it("is one line, whoever reads them, from the beginning on", () => {
    let t = pictures(80, 40, 12);
    expect(t.all).toEqual([80, 40, 12]);
    t = byConsole(t, run({ readings: 23, history: [...Array(20).fill(null), 8, 7.8, 7.6] }));
    // The console sends all it has every time, and only what is new counts.
    t = byConsole(t, run({ readings: 24, history: [...Array(20).fill(null), 8, 7.8, 7.6, 7.5] }));
    t = byPicture(t, 4, 9.1, 30, true);
    expect(t.all).toEqual([80, 40, 12, 8, 7.8, 7.6, 7.5]);
    expect(t.soft).toEqual([80, 40, 12, 9.1]);
    // The same picture is on show until the next one comes.
    expect(byPicture(t, 4, 9.1, 30, true)).toBe(t);
  });

  it("takes one width a second from a camera that takes several frames in one", () => {
    const quick = run({ cadence_ms: 250, readings: 8, history: [9, 5, 9.4, 9.2, null, 8, null, null] });
    expect(byConsole(UNTURNED, quick).all).toEqual([9.2, 8]);
  });

  it("is back at its sharpest until it is well outside, though the air moves the limit", () => {
    const [home, still] = [
      [...down(9, 3), 3, 3.4, 3.7, 3.8, 3.6, 3.3, 3.1, 3, 3],
      [3.2, 3.1, 3.3, 3.2, 3.25, 3.1],
    ];
    let turned = UNTURNED;
    const goOn = (widths: number[]) =>
      widths.map((v) => {
        const readings = turned.frames + 1;
        turned = byConsole(turned, run({ readings, history: [v], best: Math.min(turned.best, v) }));
        return turned.so;
      });
    expect(goOn(home).at(-1)).toBe("there");
    expect(new Set(goOn(still))).toEqual(new Set(["there"]));
    // Turned on from there, it is not.
    expect(goOn([3.6, 4, 4.5, 5]).at(-1)).toBe("past");
    expect(goOn([4.4, 3.8, 3.3, 3, 3, 3]).at(-1)).toBe("there");
  });

  it("keeps the best of it, also when only the exposure was set afresh", () => {
    const t = byConsole(UNTURNED, run({ readings: 3, history: [3, 3, 3], best: 2.8 }));
    expect(byConsole(t, run({ since: 9, readings: 1, history: [4], best: 3.4 }), true).best).toBe(2.8);
    expect(byConsole(t, run({ since: 9, readings: 1, history: [4], best: 3.4 })).best).toBe(3.4);
    // Until the console has measured some of it, the pictures say which way is better, and nothing more.
    expect(byConsole(UNTURNED, run()).so).toBeNull();
  });

  it("keeps its beginning however long it takes", () => {
    let t = pictures(80);
    for (let i = 1; i <= 900; i += 1) t = byConsole(t, run({ readings: 20 + i, history: [5 + i / 1000] }));
    expect(t.all[0]).toBe(80);
    expect(t.all.at(-1)).toBeCloseTo(5.9);
    expect(t.all.length).toBeLessThanOrEqual(240);
  });

  it("has the exposure found afresh twice at most, and only while there is need of it", () => {
    let t = UNTURNED;
    const answers = (since: number, stars: number, detected: number, again = false) => {
      for (let i = 1; i <= 5; i += 1) {
        const last = { frame_id: i, state: "reading", stars, detected } as const;
        const history = Array(i).fill(stars > 0 ? 8.1 : null);
        t = byConsole(t, run({ since, readings: i, history, last }), again);
      }
      return unfit(t);
    };
    const shows = (...widths: (number | null)[]) => widths.forEach((w, i) => (t = byPicture(t, 100 + i, w, 0, false)));
    answers(1, 0, 0);
    shows(40, 12);
    const thrice = [answers(1, 0, 104), answers(2, 0, 104, true), answers(3, 0, 104, true)];
    expect(thrice).toEqual(["shorter", "shorter", null]);
    // Once it measures them, whatever the last pictures were short of is there again.
    answers(4, 0, 0);
    shows(20, null, null);
    expect(unfit(t)).toBe("longer");
    expect(answers(4, 12, 21)).toBeNull();
  });

  it("begins again with another run, but not where only the exposure was set afresh", () => {
    const next = run({ since: 9, readings: 1, history: [3] });
    expect(byConsole(pictures(80, 40), next).all).toEqual([3]);
    expect(byConsole(pictures(80, 40), next, true).all).toEqual([80, 40, 3]);
  });
});

describe("the exposure the console holds", () => {
  const blown = (t: Turned, readings: number, detected = 100, stars = 0) =>
    byConsole(t, run({ readings, last: { frame_id: readings, state: "too_few_stars", detected, stars } }));

  it("is set afresh once sharp stars are all blown out, and not for a frame or two", () => {
    let t = pictures(30, 12);
    for (const i of [1, 2, 3]) t = blown(t, 20 + i);
    expect(unfit(t)).toBeNull();
    expect(unfit(blown(t, 24))).toBe("shorter");
    // As few stars as it wants anyway would only get the same exposure again.
    expect(unfit(blown(blown(blown(blown(pictures(30), 21, 30), 22, 30), 23, 30), 24, 30))).toBeNull();
    // Where no picture is on show, another page sees to it.
    expect(unfit({ ...blown(t, 24), picture: null })).toBeNull();
  });

  it("is set afresh once when nothing shows, and again only after the console has measured something", () => {
    const dark = pictures(20, null, null);
    expect(unfit(pictures(20, null))).toBeNull();
    expect(unfit(dark)).toBe("longer");
    const again = run({ since: 9, readings: 1, history: [null] });
    const after = byConsole(dark, again, true);
    expect(unfit(byPicture(byPicture(after, 8, null, 0, false), 9, null, 0, false))).toBeNull();
    const good = byConsole(after, {
      ...again,
      readings: 2,
      last: { frame_id: 2, state: "reading", detected: 30, stars: 12 },
    });
    expect(unfit(byPicture(byPicture(good, 8, null, 0, false), 9, null, 0, false))).toBe("longer");
  });

  it("is set afresh for a star it hardly shows, but only where it was one for sharp stars", () => {
    const faint = (was: Turned) => byPicture(byPicture(was, 8, 60, 0, false, 2), 9, 70, 0, false, 2);
    const sharp = byConsole(UNTURNED, run({ readings: 4, history: [3, 3, 3, 3], best: 3 }));
    expect(unfit(faint(sharp))).toBe("longer");
    expect(unfit(byPicture(byPicture(sharp, 8, 60, 0, false, 9), 9, 70, 0, false, 9))).toBeNull();
    // Far out from the beginning the camera has done what it can.
    expect(unfit(faint(byConsole(UNTURNED, run())))).toBeNull();
  });
});

it("reads the last widths through frames that found too few stars", () => {
  expect(measured({})).toBeNull();
  expect(measured({ history: [9, 8, null, 7, null, null, 6] })).toBe(7);
  expect(measured({ history: [8, ...Array(10).fill(null)] })).toBeNull();
  expect(measured({ median: { value: 4.2 }, history: [9] })).toBe(4.2);
  // None left to be seen is another thing than too few.
  const none = { history: [3, 3, 3, null, null, null, null] };
  expect(measured({ ...none, last: { detected: 6 } })).toBe(3);
  expect(measured({ ...none, last: { detected: 0 } })).toBeNull();
  expect(softest([40, null])).toBe(40);
  expect(softest([40, null, null])).toBeNull();
  expect(between([40, null, 30, null])).toEqual({ way: "smaller", ago: 1 });
});

it("sends nobody the other way for a star that only reads a little wider", () => {
  expect(between([70, 78, 66, 74, 81]).way).toBeNull();
  expect(between([70, 88])).toEqual({ way: "bigger", ago: 0 });
  // Little by little it comes to as much.
  expect(between([70, 77, 84, 90]).way).toBe("bigger");
  expect(between([70, 65, 59])).toEqual({ way: "smaller", ago: 0 });
});

it("wants to see more of a change the fainter the star is in either picture, and less where it is very bright", () => {
  const way = (...pictures: [width: number, light: number][]) => {
    const { soft, light } = pictures.reduce((was, [v, l], i) => byPicture(was, i, v, 0, false, l), UNTURNED);
    return between(soft, light).way;
  };
  expect([way([100, 8], [125, 8]), way([125, 8], [100, 8])]).toEqual(["bigger", "smaller"]);
  expect([way([100, 4.5], [125, 4.5]), way([100, 4.5], [135, 4.5])]).toEqual([null, "bigger"]);
  expect([way([100, 2], [135, 2]), way([100, 2], [155, 2])]).toEqual([null, "bigger"]);
  expect([way([125, 2], [100, 8]), way([125, 8], [100, 2])]).toEqual([null, null]);
  expect([way([110, 6], [126, 6]), way([110, 200], [126, 200])]).toEqual([null, "bigger"]);
  expect([way([110, 200], [120, 200]), way([110, 200], [98, 200])]).toEqual([null, "smaller"]);
  // Turned the wrong way a star gets fainter as it grows. The page has to say so before there is none.
  expect(way([90, 4.5], [105, 3.2], [128, 2.1])).toBe("bigger");
});

it("holds a very bright star against itself, though one picture in between shows the faint ones", () => {
  const way = (...pictures: [width: number, light: number][]) =>
    between(
      pictures.map(([v]) => v),
      pictures.map(([, l]) => l),
    );
  // Coming in all the time. The faint ones show how wide it truly is: about half as wide as one that is blown out.
  expect(way([105, 127], [100, 127], [94, 127], [45, 14], [82, 127])).toEqual({ way: "smaller", ago: 0 });
  expect(way([45, 14], [82, 127], [47, 13], [88, 127], [53, 11], [95, 127])).toEqual({ way: "bigger", ago: 0 });
  // The first time there is nothing else to hold it against, and then it is most likely right.
  expect([way([43, 16], [90, 127]).way, way([90, 127], [43, 16]).way]).toEqual(["bigger", "smaller"]);
  // One that is no longer blown out is still the same star.
  expect(way([57, 220], [62, 187], [67, 156])).toEqual({ way: "bigger", ago: 0 });
});

it("tells no way from before the star was lost: it is found again by turning back", () => {
  const line = (widths: (number | null)[], held = false) =>
    widths.reduce((was, v, i) => byPicture(was, i, v, 0, false, Infinity, held), UNTURNED).soft;
  expect(between(line([90, 110, null, null, 120])).way).toBeNull();
  expect(between(line([90, 110, null, null, 120, 100]))).toEqual({ way: "smaller", ago: 0 });
  // One picture that shows none is not a loss.
  expect(between(line([90, null, 115])).way).toBe("bigger");
  // Nobody turned back who was told to hold still.
  expect(between(line([30, null, null, 88], true)).way).toBe("bigger");
});
