// The words that go with turning the focuser, tried on somebody who does exactly what they say.
import { describe, expect, it } from "vitest";
import { focusView, type Facts } from "./guide";
import type { ImagingFocusAid } from "../api";
import { evened, heading, photoByPhoto, shownOf, UNSEEN, widthsOf, type Widths } from "./width";

/** What the page says of a star that has had these widths, and this many of them on this phone's own count. */
function told(widths: Widths, own = widths.length) {
  const medians: Widths = [];
  const last: number[] = [];
  for (const v of widths) {
    if (v == null) {
      medians.push(null);
      continue;
    }
    last.push(v);
    const five = last.slice(-5).sort((a, b) => a - b);
    medians.push((five[(five.length - 1) >> 1]! + five[five.length >> 1]!) / 2);
  }
  const shown = medians.filter((v): v is number => v != null);
  const best = Math.min(...shown);
  let stage = 0;
  for (const v of shown) if (stage % 2 === 0 ? v >= best * 1.2 : v <= best * 1.1) stage = Math.min(3, stage + 1);
  const star = {
    px: shown.at(-1),
    last_px: last.at(-1),
    best_px: best,
    held: Math.min(5, last.length),
    passed: shown.at(-1)! >= best * 1.2,
    found: stage === 3 && shown.at(-1)! <= best * 1.1,
    history: medians.slice(-120),
    lost: 0,
    saturated: false,
  };
  const { title, line } = focusView({
    online: true,
    now: 0,
    setup: { steps: [] },
    session: { session_kind: "imaging", track: { wanted: true, state: "tracking" } },
    imaging: { focus: { aid: { state: "running", stage: "fine", star, rough_frame: 1, since: 1, exposure_ms: 1000 } } },
    widths: own > 0 ? widths.slice(-own) : [],
  } as unknown as Facts);
  return `${title}: ${line}`;
}

describe("the width of the star", () => {
  it("is the middle of the last three photos, and passes over one without the star", () => {
    expect(evened([9, 8, 7, 12, 7.2, null, 7.1])).toEqual([9, 8.5, 8, 8, 7.2, null, 7.2]);
  });

  it("is this phone's own count as far as it goes back, and the console's before that", () => {
    expect(widthsOf({ history: [9, 8, 7, 6] }, [7.5, 6.5, 5.5])).toEqual([9, 7.5, 6.5, 5.5]);
    expect(widthsOf({ history: [9, 8] })).toEqual([9, 8]);
    // One or two photos cannot be evened out yet. The console's five can.
    expect(widthsOf({ history: [9, 8] }, [5, 4])).toEqual([9, 8]);
    expect(widthsOf({ history: [6] }, [9, 8, 7])).toEqual([9, 8, 7]);
    // The console's are evened out already.
    expect(shownOf({ history: [9, 8, 7, 6] })).toEqual([9, 8, 7, 6]);
    expect(shownOf({ history: [9, 8, 7, 6, 5] }, [9.5, 5.5, 5])).toEqual([9, 8, 9, 8, 5.5]);
    expect(shownOf({ history: [6] }, [9, 8, 7])).toEqual([9, 8.5, 8]);
  });

  it("goes one way when several photos agree on it, and not for one gust", () => {
    expect(heading([30, 28, 26, 24, 22, 20])).toEqual({ way: "smaller", ago: 0 });
    expect(heading([6.6, 6.7, 7.4, 8.4])).toEqual({ way: "bigger", ago: 0 });
    expect(heading([6.6, 6.7, 6.5, 6.6, 6.7]).way).toBeNull();
    expect(heading([6.6, 6.7, 6.5, 6.6, 9.8]).way).toBeNull();
    expect(heading([20, null, null, 18]).way).toBeNull();
  });
});

describe("the words while the focuser turns", () => {
  it("say which way, until it starts to grow, and then where to go back to", () => {
    expect(told([18, 18, 18, 18, 18, 18])).toBe("Turn the focuser slowly: Either way. Smaller is sharper.");
    expect(told([30, 27, 24, 21, 19, 17])).toBe("Keep going: Getting smaller. Turn until it starts to grow again.");
    // Holding still to read the number is not a new start.
    expect(told([30, 27, 24, 21, 19, ...Array<number>(9).fill(18)])).toBe(
      "Keep going: Slowly, until it starts to grow again.",
    );
    // Begun near its best and grown since: nothing has been passed, it was only turned the wrong way.
    expect(told([18, 18, 19, 21, 24, 28])).toBe("Turn the other way: It's getting bigger. The best was 18.0 px.");
    const past = [24, 20, 16, 12, 9, 7, 6.6, 6.6, 7.5, 9, 11];
    expect(told(past)).toMatch(/^Back to 6\.6 px: You've gone past/);
    // On the way back it is still where to go, and says nothing about turning round.
    expect(told([...past, 12, 10.5, 9])).toMatch(/^Back to 6\.6 px/);
    expect(told([...past, 12, 10.5, 9, 7.6, 6.9, 6.7])).toBe(
      "In focus: As sharp as it gets, 6.6 px. Lock the focuser.",
    );
  });

  it("say so when a quick hand slips past the best again on its way back", () => {
    // Nothing smaller than 7.6 px on the way back: no photo of the best, and out again on the other side.
    const past = [24, 20, 16, 12, 9, 7, 6.6, 6.6, 7.5, 9, 11, 12, 10.5, 9, 7.8, 7.7];
    expect(told(past)).toBe("Back to 6.6 px: You've gone past the sharpest point.");
    const again = [...past, 9.5, 12, 15];
    expect(told(again)).toBe("Turn back again: Past 6.6 px once more. A little slower.");
    // From there it is as it was before.
    expect(told([...again, 17, 15, 12, 9.5])).toBe("Back to 6.6 px: You've gone past the sharpest point.");
    expect(told([...again, 17, 15, 12, 9.5, 7.6, 6.8, 6.7, 6.6])).toMatch(/^In focus/);
  });

  it("do not call it sharp while it is still getting smaller than it ever was", () => {
    // A real night: through its best in one quick turn, back to there, and on down.
    const quick = [19, 25, 34, 34, 29, 11.6, 9.1, 8.8, 9.1, 26.6, 27.2, 28, 28, 19.4, 16.6, 16.4, 13.3, 11.4, 9.8];
    expect(told([...quick, 8.6, 7.9, 7.4])).toBe("Keep going: Getting smaller. Turn until it starts to grow again.");
    // That best is a new one. It has to be passed, and come back to, like any other.
    const best = [...quick, 8.6, 7.9, 7.4, 7, 6.9, 7, 6.9, 7];
    expect(told([...best, 7, 6.9, 7, 7, 6.9])).toBe("Keep going: Slowly, until it starts to grow again.");
    expect(told([...best, 7.6, 8.6, 9.4, 9.6, 8.4, 7.3, 7, 7, 6.9])).toMatch(/^In focus/);
  });

  it("stop saying to turn round once somebody has", () => {
    const out = [18, 18, 19, 21, 24, 28];
    expect(told(out)).toMatch(/^Turn the other way/);
    // One more photo while the hand turns round, then two with the star getting smaller again.
    expect(told([...out, 29, 27, 24])).toMatch(/^Keep going: Getting smaller/);
    // Or it is left alone there: the order is not given again for what was put right.
    expect(told([...out, 29, 29, 29, 29])).toBe("Turn the focuser slowly: Smaller is sharper. The best was 18.0 px.");
  });

  it("are the same on a page that was opened half way", () => {
    const past = [24, 20, 16, 12, 9, 7, 6.6, 6.6, 7.5, 9, 11, 12, 12, 12];
    for (const own of [0, 2, 5]) expect(told(past, own)).toMatch(/^Back to \d\.\d px/);
  });

  it("do not change while the air alone moves the star", () => {
    const air = [0, 0.07, -0.02, 0.09, 0.03, 0.1, 0.01, 0.12, 0.05, 0, 0.08, 0.02, 0.11, 0.04, 0.06];
    const turned = [24, 20, 16, 12, 9, 7.2, 6.7, 6.6, 7.4, 9, 11, 12, 10.5, 9, 7.2, 6.8, 6.7];
    const titles = air.map((_, n) => told([...turned, ...air.slice(0, n + 1).map((swing) => 6.6 * (1 + swing))]));
    expect([...new Set(titles.map((t) => t.split(":")[0]))]).toEqual(["In focus"]);
  });
});

/** The same chances each time. */
function dice(seed: number) {
  const one = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  return { one, swing: () => Math.sqrt(-2 * Math.log(one() + 1e-12)) * Math.cos(2 * Math.PI * one()) };
}

/** Somebody turns the focuser from out of focus by the page's words alone, one photo every second and a quarter. */
function turnIt(air: number, start: number, pace: number, seed: number) {
  const { one, swing } = dice(seed);
  const size = (off: number) => Math.hypot(6.8, 5.5 * off);
  const widths: number[] = [];
  let [off, way, t, turnedAt, misled] = [start, one() < 0.5 ? 1 : -1, 0, 0, 0];
  let [heard, was, locked] = [null as number | null, "", 0];
  while (t < 150) {
    let light = 0;
    for (let i = 0; i < 20; i += 1) {
      if (locked === 0) off += (way * pace * 1.25) / 20;
      light += size(off) / 20;
    }
    t += 1.25;
    widths.push(light * (1 + air * swing()));
    if (widths.length < 3) continue;
    const says = told(widths).split(/ \d|:/)[0]!;
    if (says === "In focus") {
      // Hands off. It has to stay so while they lock it.
      if ((locked += 1) > 3) return { seconds: t, misled, width: size(off) };
      continue;
    }
    locked = 0;
    // "Back to 6.6 px" is an order once, however long it stands there, and none after they were told to turn back again.
    const again = says === "Turn back again";
    const order =
      says === "Turn the other way" ||
      (again && was !== says) ||
      (says === "Back to" && was !== says && was !== "Turn back again");
    if (order) heard ??= t;
    else if (says !== "Back to" && !again) heard = null;
    was = says;
    // It takes a moment to act on it, and somebody who has just turned round gives that three photos.
    if (heard != null && t - heard >= 1 && t - turnedAt > 3) {
      if (Math.sign(off) !== way && Math.abs(off) > 0.25) misled += 1;
      [way, turnedAt, heard] = [-way, t, null];
    }
  }
  return { seconds: Infinity, misled, width: size(off) };
}

describe("somebody who does just what the words say", () => {
  it.each([
    ["far out, in steady air", 0.03, 3, 0.22],
    ["far out, on an ordinary night", 0.06, 3, 0.22],
    ["nearly there, in steady air", 0.03, 1.2, 0.12],
    ["nearly there, on an ordinary night", 0.06, 1.2, 0.12],
    ["there already", 0.05, 0.1, 0.12],
    ["far out, with a quick hand that never slows down", 0.06, 3, 0.45],
  ])("gets there from %s", (_, air, start, pace) => {
    const runs = Array.from({ length: 40 }, (_, i) => turnIt(air, start, pace, 100 + 7 * i));
    const there = runs.filter((r) => r.seconds < 120);
    expect(there.length).toBeGreaterThanOrEqual(36);
    // Sent the wrong way hardly ever, and what is called sharp is sharp.
    expect(runs.reduce((sum, r) => sum + r.misled, 0)).toBeLessThanOrEqual(3);
    expect(there.filter((r) => r.width > 6.8 * 1.18).length).toBeLessThanOrEqual(2);
  });
});

describe("the star's width, photo by photo", () => {
  /** What this page has of a star after these photos: its width, or null where it was missed, and how far it had moved. */
  function after(...photos: [width: number | null, moved?: number, change?: object][]) {
    let [was, x, frame] = [UNSEEN, 500, 0];
    for (const [width, moved = 0, change] of photos) {
      [x, frame] = [x + moved, frame + 1];
      const star = {
        frame_id: frame,
        picks: 1,
        history: Array(frame).fill(9),
        lost: width == null ? 1 : 0,
        last_px: width,
      };
      const aid = { since: 7, state: "running", star: { ...star, x, y: 300, ...change } } as unknown as ImagingFocusAid;
      was = photoByPhoto(was, aid);
      // Asked again before the next photo, nothing is counted twice.
      expect(photoByPhoto(was, aid)).toBe(was);
    }
    return was.widths;
  }

  it("counts every photo once, with a gap for one that missed the star", () => {
    expect(after([9], [8.5], [null], [8])).toEqual([9, 8.5, null, 8]);
  });

  it("starts afresh with another star, one found again, or when focusing begins again", () => {
    expect(after([9], [8], [12, 0, { picks: 2 }])).toEqual([12]);
    expect(after([9], [8], [12, 0, { history: [12] }])).toEqual([12]);
    expect(photoByPhoto({ ...UNSEEN, since: 6, widths: [9] }, undefined).widths).toEqual([]);
  });

  it("passes over a photo in which a knock drew the star out", () => {
    expect(after([9], [8], [14, 40], [7.5])).toEqual([9, 8, null, 7.5]);
    // Turning the focuser makes a star wider where it is, and the sky may carry a sharp one along.
    expect(after([9], [8], [14, 3])).toEqual([9, 8, 14]);
    expect(after([9], [8], [8.2, 40])).toEqual([9, 8, 8.2]);
  });

  it("goes by what it sees again after two such photos in a row", () => {
    expect(after([8], [14, 40], [14, 40], [14, 40], [14, 40])).toEqual([8, null, null, 14, 14]);
  });
});
