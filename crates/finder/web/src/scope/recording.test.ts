import { describe, expect, it } from "vitest";
import type { SessionRecording } from "../api";
import type { Facts } from "./guide";
import { fullSize, recordingLines, recordingNews, recordingNote } from "./recording";
import nights from "./test/nights.json";

/** 8:12 PM on a December evening by the clock on the wall, wherever these tests run. */
const SINCE = new Date(2026, 11, 22, 20, 12).getTime() / 1000;
const FOLDER = "2026-12-23T02-12-00Z";

/** An evening at rest, `after` seconds into a recording that has come this far. */
function facts(recording: Partial<SessionRecording> | null, after = 600, session: object = {}): Facts {
  const f = structuredClone(nights.nextNight) as unknown as Facts;
  const all = { on: true, folder: FOLDER, since: SINCE, frames: 600, solves: 570, previews: 120, ...recording };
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

describe("a recording", () => {
  it("says what it is for before there is one", () => {
    expect(recordingLines(facts(null))).toEqual([
      "It keeps what the finder camera sees and where the telescope points, for testing at home.",
    ]);
    expect(recordingNote(facts(null))).toBe("What the finder sees, for testing at home");
    expect(recordingNews(facts(null))).toBeNull();
  });

  it("says how far it has got and when it will be full, at the pace the pictures come", () => {
    expect(recordingLines(facts({}))).toEqual([
      "On since 8:12\u00a0PM: 600 pictures, 570 of them matched. It ends by itself at 3,600, about 9:10\u00a0PM.",
    ]);
    // Half as many in the same time.
    expect(recordingLines(facts({ frames: 300, solves: 1 }))[0]).toContain(
      "It ends by itself at 3,600, about 10:10\u00a0PM.",
    );
    expect(recordingNote(facts({}))).toBe("On since 8:12\u00a0PM");
  });

  it("makes no guess at that from the first few, and has none before one has come", () => {
    expect(recordingLines(facts({ frames: 1, solves: 0 }, 5))).toEqual([
      "On since 8:12\u00a0PM: 1 picture, 0 of them matched. It ends by itself at 3,600.",
    ]);
    expect(recordingLines(facts({ frames: 0, solves: 0 }))).toEqual([
      "On since 8:12\u00a0PM. No picture has come yet.",
    ]);
  });

  it("says afterwards what there is and where it is", () => {
    const said = (what: string) => [`${what} on the telescope's computer, in this folder:`, `recordings/${FOLDER}`];
    const all = said("600 pictures from 8:12\u00a0PM on are");
    expect(recordingLines(ended("stopped"))).toEqual(all);
    const raw = { wanted: 3, saved: 3 };
    expect(recordingLines(ended("stopped", { raw }))).toEqual(
      said("600 pictures and 3 full-size ones from 8:12\u00a0PM on are"),
    );
    // Of those none came.
    expect(recordingLines(ended("stopped", { raw: { ...raw, saved: 0, error: "x" } }))).toEqual(all);
    expect(recordingLines(ended("stopped", { frames: 1 }))).toEqual(said("1 picture from 8:12\u00a0PM on is"));
    expect(recordingLines(ended("stopped", { frames: 0 }))).toEqual(["No picture came, so there is nothing in it."]);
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
    const f = ended(reason);
    expect(recordingNews(f)).toEqual({ id: FOLDER, words });
    expect(recordingNote(f)).toBe("Ended by itself");
    // What there is of it is there all the same.
    expect(recordingLines(f)).toEqual([line, ...recordingLines(ended("stopped"))]);
    // Tomorrow it is not, and neither is one that somebody ended.
    expect(recordingNews(ended(reason, {}, 13 * 3600))).toBeNull();
    expect(recordingNews(ended("stopped"))).toBeNull();
    expect(recordingNews(facts({}))).toBeNull();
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
    expect(fullSize(facts({ raw: { wanted: 3, saved: 3 } }))).toEqual({
      words: "Keep 3",
      ready: true,
      line: "3 full-size pictures kept.",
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
