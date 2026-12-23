import { describe, expect, it } from "vitest";
import type { SessionRecording } from "../api";
import type { Facts } from "./guide";
import { fullSize, recordingLines, recordingNews, recordingNote, type Was } from "./recording";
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

  it("says how far it has got, and when it will be full at the pace the pictures come", () => {
    // At 590 in ten minutes it is full a second after 9:13, so to say 9:13 would be too early.
    expect(said(facts({}))).toEqual({
      note: "On since 8:12\u00a0PM",
      news: null,
      lines: ["On since 8:12\u00a0PM, 16% full. It ends by itself about 9:14\u00a0PM."],
    });
    // Half as many in the same time.
    expect(said(facts({ frames: 300 })).lines).toEqual([
      "On since 8:12\u00a0PM, 8% full. It ends by itself about 10:12\u00a0PM.",
    ]);
  });

  it("makes no guess at that in the first minute, and has nothing to tell before one has come", () => {
    const lines = (frames: number, after: number) => said(facts({ frames }, after)).lines;
    expect(lines(0, 5)).toEqual(["On since 8:12\u00a0PM. No picture has come yet."]);
    expect(lines(1, 5)).toEqual(["On since 8:12\u00a0PM. It ends by itself when it is full."]);
    expect(lines(59, 59)).toEqual(["On since 8:12\u00a0PM, 1% full. It ends by itself when it is full."]);
    expect(lines(60, 60)).toEqual(["On since 8:12\u00a0PM, 1% full. It ends by itself about 9:12\u00a0PM."]);
  });

  it("says so when the finder camera has gone silent, and not when that would end", () => {
    const silent = (s: number) => said(facts({}, 600, { node: { last_frame_age_s: s } })).lines;
    expect(silent(200)).toEqual([
      "On since 8:12\u00a0PM, 16% full. Nothing has come from the finder camera for 3 min.",
    ]);
    expect(silent(14)).toEqual(said(facts({})).lines);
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
    ],
  ] as const)("is news once it has ended by itself: %s", (reason, words, line) => {
    // What there is of it is there all the same.
    const all = { note: "Ended by itself", news: { id: FOLDER, words }, lines: [line, ...KEPT] };
    expect(said(ended(reason))).toEqual(all);
    // Tomorrow it is not.
    expect(said(ended(reason, {}, 13 * 3600))).toEqual({ ...all, note: NEVER.note, news: null });
  });

  it("is known to have ended when the telescope's computer has started again and says nothing of it", () => {
    expect(said(facts(null), WAS)).toEqual({
      note: "Ended by itself",
      news: { id: FOLDER, words: "The recording has stopped" },
      lines: ["It ended when the telescope's computer started again. Turn it on again for another one.", ...KEPT],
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
    const kept = "3 full-size pictures kept.";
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
