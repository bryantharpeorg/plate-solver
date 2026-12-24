import { describe, expect, it } from "vitest";
import type { ImagingFocusAid, ImagingView } from "../api";
import { betterLength, carriedOver, lengthOf, LONG_MS, looked, nothingYet, searched, SHORT_MS, slow } from "./faint";
import type { Facts } from "./guide";

const NOW = 1_797_990_000;
type Aid = Partial<ImagingFocusAid>;
const aid = (more: Aid = {}) =>
  ({ state: "finding", check: false, stage: "rough", since: NOW, exposure_ms: SHORT_MS, ...more }) as ImagingFocusAid;
const view = (is?: ImagingFocusAid) => ({ state: "ready", focus: { unit: "px", aid: is } }) as ImagingView;
const star = { px: 9, picks: 1 } as ImagingFocusAid["star"];

/** The page through one answer of the console's after another, and through what it finds in each photo. */
function page({ held = true, begun = aid() } = {}) {
  let [f, frame] = [{ now: NOW, imaging: view() } as Facts, 0];
  const it = {
    facts: () => f,
    aid: () => f.imaging!.focus!.aid!,
    hears: (is: ImagingFocusAid | undefined, after = 0) => {
      f = { ...f, now: f.now + after };
      const shown = carriedOver(f, view(is), held);
      f = { ...f, imaging: shown, ...searched(f, view(is), shown, held) };
      return it;
    },
    /** A photo more of the focusing on show, with a ring in it this wide, nothing, or nothing that can be read. */
    sees: (...widths: (number | null | undefined)[]) => {
      for (const width of widths) {
        it.hears({ ...it.aid(), rough_frame: (frame += 1) });
        f = { ...f, search: looked(f.search!, it.aid().since, frame, width) };
      }
      return it;
    },
    set: (change: Partial<Facts>) => ((f = { ...f, ...change }), it),
    better: () => betterLength(f.search!, it.aid(), held),
    says: () => {
      const { title, line } = nothingYet(f, it.aid()) ?? {};
      return title && `${title}: ${line}`;
    },
  };
  return it.hears(begun);
}

describe("how long each photo takes", () => {
  it("is a second to begin with, or what worked last tonight", () => {
    const f = (more: object = {}) => ({ now: NOW, setup: null, ...more }) as Facts;
    const last = (more: Aid) => f({ imaging: view(aid({ state: "ended", ended_reason: "done", ...more })) });
    const [faint, tonight, yesterday] = [{ exposure_ms: LONG_MS }, NOW - 3 * 3600, NOW - 20 * 3600];
    expect(lengthOf(f(), 0)).toBe(SHORT_MS);
    // The console knows it whoever focused last, and this phone where the console has seen to something else since.
    expect(lengthOf(last({ ...faint, since: tonight }), 0)).toBe(LONG_MS);
    expect(lengthOf(f(), tonight)).toBe(LONG_MS);
    expect(lengthOf(last({ since: NOW - 60 }), tonight)).toBe(SHORT_MS);
    // Neither a photograph's own check, nor one that was broken off, nor another night says anything about it.
    expect(lengthOf(last({ ...faint, check: true }), 0)).toBe(SHORT_MS);
    expect(lengthOf(last({ ...faint, ended_reason: "stopped" }), 0)).toBe(SHORT_MS);
    expect(lengthOf(last({ ...faint, since: yesterday }), yesterday)).toBe(SHORT_MS);
    // Another filter or lens, and it is all to be found out again.
    const setup = { steps: [{ id: "imaging_focus", state: "not_done", reason: "The optics changed" }] };
    expect(lengthOf(f({ setup }), tonight)).toBe(SHORT_MS);
  });

  it("is five after three photos in a row that show nothing at all", () => {
    expect(page().sees(null, null).better()).toBeNull();
    expect(page().sees(null, null, null).better()).toBe(LONG_MS);
    // They are as long as that already.
    const long = page({ begun: aid({ exposure_ms: LONG_MS }) });
    expect(long.sees(null, null, null).better()).toBeNull();
  });

  it("stays a second once there was a ring or a star, whatever comes after", () => {
    expect(page().sees(null, 400, null, null, null, null, null).better()).toBeNull();
    const lost = page()
      .hears(aid({ stage: "fine", star }))
      .hears(aid());
    expect(lost.sees(null, null, null, null).better()).toBeNull();
  });

  it("stays a second for photos that can't be read, and while nothing holds the sky", () => {
    expect(page().sees(undefined, undefined, undefined, undefined).better()).toBeNull();
    expect(page({ held: false }).sees(null, null, null, null).better()).toBeNull();
  });

  it("is a second again when it was only the cover, and five once more when it was not", () => {
    const five = { since: NOW + 1, exposure_ms: LONG_MS };
    const asks = () => {
      const long = page().sees(null, null, null);
      return long.hears(aid({ ...five, rough_frame: 3 })).sees(null, null, null);
    };
    // Whoever has turned the focuser until a ring showed is not to be held up now.
    expect(asks().sees(400).better()).toBeNull();
    const at = asks().hears(aid({ ...five, stage: "fine", star }));
    expect(at.better()).toBe(SHORT_MS);
    at.set({ retry: { of: NOW + 1, ms: SHORT_MS, until: NOW + 30 } });
    at.hears(aid({ since: NOW + 2, rough_frame: 7 })).sees(null, null, null);
    expect(at.better()).toBe(LONG_MS);
    // Nothing in those either, so the stars are faint, and that is known from there on.
    at.set({ retry: { of: NOW + 2, ms: LONG_MS, until: NOW + 30 } });
    at.hears(aid({ ...five, since: NOW + 3, stage: "fine", star }));
    expect([at.better(), at.facts().search!.longer]).toEqual([null, true]);
  });
});

describe("ending the focusing and beginning again with photos of another length", () => {
  const [stopped, next] = [
    aid({ state: "ended", ended_reason: "stopped" }),
    aid({ since: NOW + 1, exposure_ms: LONG_MS }),
  ];
  const retry = { of: NOW, ms: LONG_MS, until: NOW + 30 };
  const empty = () => page().sees(null, null, null);

  it("shows nothing of it until the first of those has come", () => {
    const it = empty().set({ retry });
    for (const is of [stopped, undefined, next, { ...next, state: "finding" as const }])
      expect(it.hears(is, 1).aid()).toMatchObject({ since: NOW, state: "finding", rough_frame: 3 });
    expect(it.hears({ ...next, rough_frame: 4 }, 6).aid()).toMatchObject({ since: NOW + 1, rough_frame: 4 });
    // That is a new focusing, and one that knows what the short ones have shown.
    expect(it.facts()).toMatchObject({ retry: null, search: { since: NOW + 1, blank: 0, longer: true } });
    expect(it.sees(null).better()).toBeNull();
  });

  it("goes the same way on another phone that has seen those photos too", () => {
    const at = empty();
    expect(at.hears(stopped, 1).aid().state).toBe("finding");
    expect(at.hears(next, 1).aid().since).toBe(NOW);
    // It may have been quicker than this phone asks.
    expect(empty().hears(next, 1).aid().since).toBe(NOW);
    expect(at.hears({ ...next, rough_frame: 4 }, 20).facts().search).toMatchObject({ since: NOW + 1, longer: true });
    // Nobody has begun it again, so somebody has stopped it.
    expect(empty().hears(stopped, 1).hears(stopped, 6).aid().state).toBe("ended");
  });

  it("is over when the next one fails, or somebody lets go", () => {
    const failed = { ...next, state: "ended" as const, ended_reason: "failed" as const };
    expect(empty().set({ retry }).hears(failed, 1).aid()).toMatchObject({ since: NOW + 1, state: "ended" });
    expect(
      empty()
        .set({ look: { of: NOW, from: NOW } })
        .hears(stopped, 1)
        .aid().state,
    ).toBe("ended");
    expect(page().sees(400, null, null, null).hears(stopped, 1).aid().state).toBe("ended");
  });

  it("says nothing of the last look that a star is let go of with, unless somebody has let go of it", () => {
    const five = { exposure_ms: LONG_MS, star };
    const last = aid({ exposure_ms: LONG_MS, stage: undefined, field: true });
    const at = page({ begun: aid({ ...five, stage: "fine" }) }).set({ retry: { ...retry, ms: SHORT_MS } });
    expect(at.hears(last, 1).aid()).toMatchObject(five);
    expect(
      at
        .set({ retry: null, look: { of: NOW, from: NOW } })
        .hears(last, 1)
        .aid().field,
    ).toBe(true);
  });
});

describe("while the photos show nothing", () => {
  const long = () =>
    page()
      .sees(null, null, null)
      .hears(aid({ since: NOW + 1, exposure_ms: LONG_MS, rough_frame: 3 }));

  it("the page says what it is doing about it, and then what to look at", () => {
    expect(page().says()).toBe("Finding a star: Taking a first photo of the whole field.");
    expect(page().sees(null).says()).toBe("Finding a star: Nothing in it yet. It takes another.");
    expect(
      page()
        .sees(null, null, null)
        .set({ retry: { of: NOW, ms: LONG_MS, until: NOW + 30 } })
        .says(),
    ).toBe("No stars yet: Trying 5 s photos.");
    expect(long().says()).toBe("No stars yet: Trying 5 s photos.");
    expect(long().sees(null, null).says()).toBe("No stars yet: Trying 5 s photos.");
    expect(long().sees(null, null, null).says()).toBe("Still no stars: Is the cover off?");
    // With the cover off, the focus is further out than any photo shows.
    expect(
      long()
        .sees(...Array<null>(6).fill(null))
        .says(),
    ).toBe("Still no stars: Is the cover off? If it is, turn the focuser until something shows.");
  });

  it("the phone that can do nothing about it says no more than it knows", () => {
    expect(page().sees(null, null, null).says()).toBe("No stars yet: Is the cover off?");
  });

  it("a ring says it all, and one photo without it does not end that", () => {
    expect(page().sees(400).says()).toBeUndefined();
    expect(page().sees(400, null).says()).toBeUndefined();
    expect(page().sees(400, null, null, null).says()).toMatch(/^Nothing there now: Turn back a little/);
    // Nothing can be read in it, but there is a picture to go by.
    expect(page().sees(undefined).says()).toBeUndefined();
  });

  it("a star that is gone is looked for again", () => {
    const lost = page()
      .hears(aid({ stage: "fine", star }))
      .hears(aid());
    expect(lost.says()).toBe("Finding a star: It lost the last one.");
    expect(lost.sees(null).says()).toBe("Finding a star: Nothing in it yet. It takes another.");
  });
});

it("says why it is slow, and that the stars are faint only where shorter photos have shown none", () => {
  const five = { since: NOW + 1, exposure_ms: LONG_MS, stage: "fine" as const, star };
  const says = (at: ReturnType<typeof page>) => slow(at.facts(), at.aid());
  expect(says(page().hears(aid({ stage: "fine", star })))).toBeNull();
  expect(says(page().hears(aid(five)))).toBe("Each photo takes 5 s.");
  const faint = page().sees(null, null, null).hears(aid(five));
  expect(says(faint)).toBe("Faint stars here, so each photo takes 5 s.");
  // Lost for a while and found again, they are no brighter.
  const { stage: _, star: __, ...long } = five;
  expect(says(faint.hears(aid(long)).sees(null, null, null).hears(aid(five)))).toBe(
    "Faint stars here, so each photo takes 5 s.",
  );
  // It had asked about the cover by then, and that may have been it.
  const covered = page()
    .sees(null, null, null)
    .hears(aid({ ...long, rough_frame: 3 }))
    .sees(null, null, null);
  expect(says(covered.hears(aid(five)))).toBe("Each photo takes 5 s.");
});
