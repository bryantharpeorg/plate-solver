import { describe, expect, it } from "vitest";
import type { SessionRecording } from "../api";
import type { Facts } from "./guide";
import { filled, fullSize, recordingLines, recordingNews, recordingNote, type Was } from "./recording";
import nights from "./test/nights.json";

/** 8:12 PM on a December evening by the clock on the wall, wherever these tests run. */
const SINCE = new Date(2026, 11, 22, 20, 12).getTime() / 1000;
const FOLDER = "2026-12-23T02-12-00Z";
const WAS = { folder: FOLDER, since: SINCE };

/** An evening at rest, `after` seconds into a recording that has come this far. */
function facts(recording: Partial<SessionRecording> | null, after = 600, session: object = {}): Facts {
  const f = structuredClone(nights.nextNight) as unknown as Facts;
  const all = { on: true, ...WAS, frames: 590, solves: 570, previews: 24, ...recording };
  Object.assign(
    f.session!,
    { track: { wanted: false, state: "off" } },
    session,
    recording != null && { recording: all },
  );
  return { ...f, now: SINCE + after };
}
const ended = (reason: SessionRecording["ended_reason"], more: Partial<SessionRecording> = {}, after?: number) =>
  facts({ on: false, ended_reason: reason, ...more }, after);
/** Everything that is said of it: in the menu, above the sheet, and on its own sheet. */
const said = (f: Facts, was: Was | null = null) => ({
  note: recordingNote(f, was),
  news: recordingNews(f, was),
  lines: recordingLines(f, was),
});
/** From when until when, and how long after the last one each frame comes, in seconds from the beginning. */
type Frames = [from: number, to: number, each: number][];
/** What a phone knows after it has asked once a second for so long. Its frames come like that. */
function watched(frames: Frames, asked: [from: number, to: number][], set = (s: number) => s): Facts {
  const times = frames.flatMap(([from, to, each]) =>
    Array.from({ length: Math.floor((to - from) / each) }, (_, i) => from + (i + 1) * each),
  );
  let f = facts({ frames: 0 }, 0);
  for (const [from, to] of asked)
    for (let s = from; s <= to; s++) {
      const come = times.filter((t) => t <= s);
      const node = { last_frame_age_s: s - (come.at(-1) ?? 0) };
      const { filling } = f;
      f = facts({ frames: come.length }, set(s), { node });
      f.filling = filled(filling, f.session!, f.now);
    }
  return f;
}
const NEVER = {
  note: "What the finder sees, for testing at home",
  news: null,
  lines: ["It keeps what the finder camera sees and where the telescope points, for testing at home."],
};
const KEPT = [
  "It began at 8:12\u00a0PM and is on the telescope's computer, in this folder:",
  "recordings/2026-12-23T02-12-00Z",
];

describe("a recording", () => {
  it("says what it is for before there is one", () => {
    expect(said(facts(null))).toEqual(NEVER);
  });

  it("says how far it has got, and when it will be full at the pace the frames come", () => {
    // One every 1.02 s fill it in 61 minutes and 12 seconds, so to say 9:13 would be too early.
    expect(said(watched([[0, 600, 1.02]], [[0, 600]]))).toEqual({
      note: "On since 8:12\u00a0PM",
      news: null,
      lines: ["On since 8:12\u00a0PM, 16% full. It ends by itself about 9:14\u00a0PM."],
    });
  });

  it("has nothing to tell before one has come, and no time before it has seen how fast they do", () => {
    const lines = (...asked: [number, number]) => said(watched([[0.4, 900, 1.02]], [asked])).lines;
    expect(lines(0, 1)).toEqual(["On since 8:12\u00a0PM. No picture has come yet."]);
    expect(lines(0, 5)).toEqual(["On since 8:12\u00a0PM. It ends by itself when it is full."]);
    expect(lines(0, 60)).toEqual(["On since 8:12\u00a0PM, 1% full. It ends by itself about 9:14\u00a0PM."]);
    // Nor on a phone that has only just been taken out of the pocket.
    expect(lines(600, 619)).toEqual(["On since 8:12\u00a0PM, 16% full. It ends by itself when it is full."]);
    expect(lines(600, 625)).toEqual(["On since 8:12\u00a0PM, 17% full. It ends by itself about 9:14\u00a0PM."]);
  });

  it.each<[string, Frames, [number, number][], string]>([
    // 100 seconds later than it would have been.
    [
      "the finder camera had a pause",
      [
        [0, 300, 1.02],
        [400, 500, 1.02],
      ],
      [[0, 460]],
      "9:15",
    ],
    [
      "it had a short one",
      [
        [0, 300, 1],
        [312, 900, 1],
      ],
      [[0, 340]],
      "9:13",
    ],
    [
      "it takes its time from then on",
      [
        [0, 300, 0.25],
        [300, 900, 2],
      ],
      [[0, 440]],
      "9:37",
    ],
    [
      "nobody was looking for a while",
      [
        [0, 300, 0.25],
        [300, 900, 2],
      ],
      [
        [0, 200],
        [500, 530],
      ],
      "9:37",
    ],
  ])("goes by how they come now where %s", (_, frames, asked, at) => {
    const [line] = said(watched(frames, asked)).lines;
    expect(line).toMatch(new RegExp(`It ends by itself about ${at}\u00a0PM\\.$`));
  });

  it.each([
    ["five hours slow", 5 * 3600, "2:12\u00a0AM"],
    ["two minutes fast", -120, "9:10\u00a0PM"],
  ])("knows when it will be full also where the console's clock was %s, and is set right", (_, by, at) => {
    // After five minutes. One more minute later there are 54 minutes to go.
    const f = watched([[0, 600, 1]], [[0, 360]], (s) => (s < 300 ? s : s + by));
    expect(said(f).lines).toEqual([`On since 8:12\u00a0PM, 10% full. It ends by itself about ${at}.`]);
  });

  it("begins anew with the next one", () => {
    const before = watched([[0, 600, 1]], [[0, 600]]).filling;
    const next = facts({ folder: "2026-12-23T03-00-00Z", frames: 2 }, 601, { node: { last_frame_age_s: 0 } });
    expect(filled(before, next.session!, next.now)).toEqual({ of: "2026-12-23T03-00-00Z", at: [[2, SINCE + 601]] });
    expect(filled(before, ended("stopped").session!, SINCE + 601)).toBeNull();
    // How fast the last one filled says nothing of it.
    const [line] = said({ ...next, filling: before }).lines;
    expect(line).toBe("On since 8:12\u00a0PM. It ends by itself when it is full.");
  });

  it("names no time where nothing is added to it", () => {
    const at = [580, 590, 600].map((s): [number, number] => [600, SINCE + s]);
    const [line] = said({ ...facts({}, 600), filling: { of: FOLDER, at } }).lines;
    expect(line).toBe("On since 8:12\u00a0PM, 16% full. It ends by itself when it is full.");
  });

  it("says so when the finder camera has gone silent, and not when that would end", () => {
    const silent = (s: number) => said(facts({}, 600, { node: { last_frame_age_s: s } })).lines;
    expect(silent(200)).toEqual([
      "On since 8:12\u00a0PM, 16% full. Nothing has come from the finder camera for 3 min.",
    ]);
    expect(silent(14)).toEqual(["On since 8:12\u00a0PM, 16% full. It ends by itself when it is full."]);
  });

  it("says afterwards where it is", () => {
    expect(said(ended("stopped"))).toEqual({ ...NEVER, lines: KEPT });
    expect(said(ended("stopped", { frames: 0 })).lines).toEqual(["No picture came, so there is nothing in it."]);
  });

  it.each([
    ["limit", "The recording is full", "It was full, so it ended by itself. Turn it on again for another one."],
    [
      "node_restarted",
      "The recording has stopped",
      "It ended when the finder camera started again. Turn it on again for another one.",
    ],
    [
      "write_failed",
      "The recording has stopped",
      "It ended because it could not be saved. Check that the disk has room.",
      // What there is of it is there all the same.
      ["What came before that is on the telescope's computer, in this folder:", KEPT[1]],
    ],
  ] as const)("is news once it has ended by itself: %s", (reason, words, line, kept: readonly unknown[] = KEPT) => {
    const all = { note: "Ended by itself", news: { id: FOLDER, words }, lines: [line, ...kept] };
    expect(said(ended(reason))).toEqual(all);
    // Tomorrow it is not.
    expect(said(ended(reason, {}, 13 * 3600))).toEqual({ ...all, note: NEVER.note, news: null });
  });

  it("is known to be over when the telescope's computer has started again and says nothing of it, but not why", () => {
    expect(said(facts(null), WAS)).toEqual({
      note: "No longer on",
      news: { id: FOLDER, words: "The recording has stopped" },
      lines: [
        "The recording is off now, because the telescope's computer has started again since. Turn it on again for another one.",
        ...KEPT,
      ],
    });
    // Tomorrow that is over, and before the first answer nobody knows.
    expect(said(facts(null, 13 * 3600), WAS)).toEqual(NEVER);
    expect(said({ ...facts(null), session: null }, WAS)).toEqual(NEVER);
    // One that it does speak of is the one that counts.
    const other = { ...WAS, folder: "2026-12-23T01-00-00Z" };
    expect(said(facts({}), other)).toEqual(said(facts({})));
    expect(said(ended("stopped"), other)).toEqual(said(ended("stopped")));
  });
});

describe("full-size pictures", () => {
  const still = "For full-size pictures the telescope has to stand still, without following the sky.";

  it("can be kept while the telescope stands still", () => {
    expect(fullSize(facts({}))).toEqual({ words: "Keep 3", ready: true });
    // It was to follow the sky, and has stopped by itself.
    const lost = { track: { wanted: true, state: "off", ended_reason: "link_lost" } };
    expect(fullSize(facts({}, 600, lost))).toEqual({ words: "Keep 3", ready: true });
  });

  it.each([
    ["following the sky", { track: { wanted: true, state: "tracking" } }],
    ["waiting to follow it", { track: { wanted: true, state: "armed" } }],
    ["waiting for a target near the zenith", { track: { wanted: true, state: "keyhole_wait" } }],
    ["on its way to a target", { goto: { state: "slewing", target_id: "NGC 1976" } }],
    ["rolling to a stop", { mount: { connected: true, moving: true } }],
    ["nudged", { axis_move: { tool: "nudge", state: "moving" } }],
  ])("not while it is %s", (_, session) => {
    expect(fullSize(facts({}, 600, session))).toEqual({ words: "Keep 3", ready: false, line: still });
  });

  it("are counted as they come, and only one set of them at a time", () => {
    expect(fullSize(facts({ raw: { wanted: 3, saved: 1 } }))).toEqual({ words: "1 of 3", ready: false });
    const all = { raw: { wanted: 3, saved: 3 } };
    // After two presses there are six in the folder, and the console tells of three.
    const kept = "The last 3 are kept.";
    expect(fullSize(facts({ raw: { wanted: 1, saved: 1 } })).line).toBe("The last one is kept.");
    expect(fullSize(facts(all))).toEqual({ words: "Keep 3", ready: true, line: kept });
    expect(fullSize(facts(all, 600, { track: { wanted: true, state: "tracking" } }))).toEqual({
      words: "Keep 3",
      ready: false,
      line: `${kept} For more the telescope has to stand still, without following the sky.`,
    });
  });

  it.each([
    ["the mount started moving", "the telescope started to move"],
    ["no raw frame arrived within 15 s", "the next one took too long"],
    ["this scope node cannot send raw frames", "the telescope's computer is too old a version for them"],
    ["the raw frame request failed", "the finder camera did not answer"],
  ])("say why there are fewer: %s", (error, why) => {
    const f = facts({ raw: { wanted: 3, saved: 1, error } });
    expect(fullSize(f)).toEqual({
      words: "Keep 3",
      ready: true,
      line: `Only 1 of 3 full-size pictures came: ${why}.`,
    });
  });
});
