// The focus page says whether the telescope follows the sky (103 US3): the whole page, told what the console's aid says
// of it and whether Track is on.
import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import type { ImagingFocusAid } from "../api";
import { button, fresh, headline, night, open, passes, tap, type Body, type Recorded } from "./page";

fresh();

const TODAY = "The star will drift off: the mount isn't following.";
const DRIFTED = "It drifted off: the mount isn't following.";
const STOPPED = "The star will drift off: the telescope was stopped.";
const NOT_YET = "Not following the sky yet: ";
const FOLLOW = "Follow the sky";

type Follow = ImagingFocusAid["follow"];
const waiting = (reason: string): Follow => ({ state: "waiting", reason });
const OFF: Follow = { state: "off" };
const FOLLOWING: Follow = { state: "following" };

/** A reason the console gives, and what the page says of it after "Not following the sky yet: ". */
const WAITS = [
  ["the finder camera's last live solve is more than 5 s old", "the finder can't see the stars."],
  ["the finder camera has no live solve yet", "the finder can't see the stars."],
  ["the night has no sync yet", "the finder can't see the stars."],
  ["the mount is already moving", "the mount is still moving."],
  ["here is below the minimum altitude", "it points too low."],
  ["here is below the horizon", "it points too low."],
  ["Sun is up", "the Sun is up, or too close."],
  ["here is not pointable: Sun guard", "the Sun is up, or too close."],
  ["The mount was power-cycled: sync again first", "the mount lost power and has to find its place."],
  ["no mount is connected", "the mount isn't ready."],
] as const;

const STAR = { window: { x: 0, y: 0, width: 256, height: 256 }, x: 128, y: 128, picks: 1, lost: 0, found: false };
type Star = NonNullable<ImagingFocusAid["star"]>;
const star = (change: Partial<Star>): Star => ({
  ...STAR,
  frame_id: 1,
  px: 9,
  last_px: 9,
  held: 5,
  history: [9, 9, 9, 9, 9],
  passed: false,
  saturated: false,
  ...change,
});
/** The page's two ways of saying it: of a star that is still being read, and of one that has been seen. */
const NEW_STAR = star({ px: undefined, last_px: undefined, held: 0, history: [] });
const SEEN_STAR = star({});
/** Lost for more than one photo. */
const LOST_STAR = star({ lost: 2 });

interface Told {
  star?: Star;
  follow?: Follow;
  track?: boolean;
  pushOnly?: boolean;
}

/** What the console says from now on: the star the aid reads, how it follows, and whether Track holds. */
const tell =
  ({ star = SEEN_STAR, follow, track = false, pushOnly = false }: Told) =>
  (n: Recorded) => {
    const since = n.session.time - 20;
    const aid = { state: "running", check: false, stage: "fine", since, exposure_ms: 1000, readings: 5, history: [] };
    n.imaging = { ...n.imaging, focus: { unit: "px", record: {}, aid: { ...aid, star, follow } } };
    n.session["track"] = track
      ? { wanted: true, state: "tracking", target: { id: "here", ra_deg: 40, dec_deg: 30 } }
      : { wanted: false, state: "off" };
    const steps = n.setup["steps"] as Body[];
    Object.assign(
      steps.find((s) => s["id"] === "first_solve")!,
      { note: pushOnly ? "Push-to only" : undefined },
    );
  };

const said = () => [headline(), document.querySelector("header.say p")?.textContent];
/** The small buttons under the line. The one for the sound is a picture only. */
const small = () =>
  [...document.querySelectorAll<HTMLElement>(".others button.quiet")].map((b) => b.textContent).filter(Boolean);

it("says why the star drifts, and has the telescope follow again after a Stop", async () => {
  // US3-S1: while it waits, each of the console's reasons has its words, wherever the page says that the star drifts.
  const at = await open(night("nextNight", tell({ star: NEW_STAR, follow: waiting(WAITS[0][0]) })));
  for (const [reason, words] of WAITS) {
    await passes(at, 1, tell({ star: NEW_STAR, follow: waiting(reason) }));
    expect(said(), reason).toEqual(["Hold still", NOT_YET + words]);
  }
  expect(small()).toEqual(["Another star"]);
  await passes(at, 1, tell({ follow: waiting("the night has no sync yet") }));
  expect(said()).toEqual(["Turn the focuser slowly", `${NOT_YET}the finder can't see the stars.`]);
  expect(small()).toEqual(["Another star"]);

  // US3-S2: after a Stop it says so, and the last button asks to follow, whatever the line.
  await passes(at, 1, tell({ star: NEW_STAR, follow: OFF }));
  expect(said()).toEqual(["Hold still", STOPPED]);
  expect(small()).toEqual(["Another star", FOLLOW]);
  await passes(at, 1, tell({ star: star({ saturated: true }), follow: OFF }));
  expect(said()[1]).toBe("Too bright to measure well. Pick another star.");
  expect(small()).toEqual(["Another star", FOLLOW]);
  await passes(at, 1, tell({ follow: OFF }));
  expect(said()).toEqual(["Turn the focuser slowly", STOPPED]);
  expect(small()).toEqual(["Another star", FOLLOW]);
  expect(at.told).toEqual([]);
  await tap(FOLLOW);
  expect(at.told).toEqual(['POST /api/track {"on":true,"here":true}']);

  // US3-S3: while Track follows there is no such line and no such button.
  await passes(at, 1, tell({ follow: FOLLOWING, track: true }));
  expect(said()).toEqual(["Turn the focuser slowly", "Either way. Smaller is sharper."]);
  expect(small()).toEqual(["Another star"]);
  await passes(at, 1, tell({ star: NEW_STAR, follow: FOLLOWING, track: true }));
  expect(said()).toEqual(["Hold still", "Measuring the star."]);
  await passes(at, 1, tell({ star: LOST_STAR, follow: FOLLOWING, track: true }));
  expect(said()).toEqual(["Star lost", "Hold still, or pick another."]);
  expect(screen.queryByRole("button", { name: FOLLOW })).toBeNull();
  // The console is asked about the aid and about Track one after the other, and either answer can be the older one.
  for (const told of [
    { follow: FOLLOWING },
    { follow: OFF, track: true },
    { follow: waiting("Sun is up"), track: true },
  ]) {
    await passes(at, 1, tell(told));
    expect(said()).toEqual(["Turn the focuser slowly", "Either way. Smaller is sharper."]);
    expect(small()).toEqual(["Another star"]);
  }

  // US3-S4: a lost star keeps its title, and its line is that of a waiting or a stopped mount.
  await passes(at, 1, tell({ star: LOST_STAR, follow: waiting("the mount is already moving") }));
  expect(said()).toEqual(["Star lost", `${NOT_YET}the mount is still moving.`]);
  expect(small()).toEqual(["Another star"]);
  await passes(at, 1, tell({ star: LOST_STAR, follow: OFF }));
  expect(said()).toEqual(["Star lost", STOPPED]);
  expect(small()).toEqual(["Another star", FOLLOW]);

  // US3-S5: an aid that says nothing of following, and a telescope that is only pushed, are told of as before.
  for (const told of [{}, { follow: OFF, pushOnly: true }, { follow: waiting("Sun is up"), pushOnly: true }]) {
    await passes(at, 1, tell({ ...told, star: NEW_STAR }));
    expect(said()).toEqual(["Hold still", TODAY]);
    await passes(at, 1, tell({ ...told, star: LOST_STAR }));
    expect(said()).toEqual(["Star lost", DRIFTED]);
    await passes(at, 1, tell(told));
    expect(said()).toEqual(["Turn the focuser slowly", TODAY]);
    expect(small()).toEqual(["Another star"]);
  }

  // Before a star is picked, the lines and buttons stay as they are (FR-010).
  await passes(at, 1, (n) => {
    tell({ follow: OFF })(n);
    const { aid } = (n.imaging as unknown as { focus: { aid: Body } }).focus;
    Object.assign(aid, { state: "finding", stage: "rough", star: undefined, rough_frame: 1 });
  });
  expect(screen.queryByText(STOPPED)).toBeNull();
  expect(button("Stop focusing")).toBeTruthy();
  expect(screen.queryByRole("button", { name: FOLLOW })).toBeNull();
});
