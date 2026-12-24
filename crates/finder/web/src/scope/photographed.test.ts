import { describe, expect, it } from "vitest";
import { focused, stageNow, type Facts } from "./guide";
import { photographed } from "./photographed";
import nights from "./test/nights.json";

/** The night after one with the camera, with its focus still to be settled. */
function night(change: (f: Facts) => void): Facts {
  const f = { ...structuredClone(nights.nextNight), online: true } as unknown as Facts;
  f.now = f.session!.time ?? 0;
  change(f);
  return f;
}
/** The name of a photograph that began this long ago. */
const name = (f: Facts, ago: number) =>
  `${new Date((f.now - ago) * 1000).toISOString().slice(0, 19).replaceAll(":", "-")}Z-NGC-281`;
const listed =
  (ago: number, saved = true) =>
  (f: Facts) =>
    void (f.plan = {
      state: "ended",
      items: [{ stacked_subs: 40, ...(saved && { saved_runs: [name(f, ago)] }) }],
    } as never);
const cut = (ago: number) => (f: Facts) => void (f.imaging!.unfinished_run = `runs/${name(f, ago)}`);
const HOUR = 3600;

describe("a phone that nobody has told that last time's focus will do", () => {
  it("does not ask for it once anything has been photographed tonight", () => {
    expect(focused(night(() => {}))).toBe(false);
    // The list of tonight outlives a restart of the telescope's computer, and so does the name of what it cut off.
    for (const done of [listed(2 * HOUR), cut(2 * HOUR)]) expect(focused(night(done))).toBe(true);
    expect(stageNow(night(listed(2 * HOUR)))).toBe("choose");
  });

  it("asks when that was another night, or nothing came of it", () => {
    for (const before of [listed(20 * HOUR), listed(HOUR, false), cut(20 * HOUR)])
      expect(focused(night(before))).toBe(false);
  });

  it("asks again when somebody has turned the focuser since", () => {
    const f = night(listed(2 * HOUR));
    expect([photographed(f, f.now - 3 * HOUR), photographed(f, f.now - HOUR)]).toEqual([true, false]);
  });
});
