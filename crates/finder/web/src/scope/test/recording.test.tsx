// Keeping what the finder camera sees: switched on where that camera is, and told of where it matters.
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LiveReport, SessionRecording } from "../../api";
import { clock } from "../words";
import {
  button,
  fresh,
  headline,
  later,
  more,
  night,
  open,
  poke,
  press,
  stop,
  tap,
  type Body,
  type Name,
  type Recorded,
} from "./page";

fresh();
beforeEach(() => vi.stubGlobal("scrollTo", () => {}));

const FOLDER = "2026-12-23T02-12-00Z";
const failed = { on: false, ended_reason: "write_failed" } as const;
const sheet = () => within(screen.getByRole("dialog"));
const FINDER = /^Finder camera/;
const orders = (at: { told: string[] }) => at.told.filter((t) => t.includes("/api/record"));

/** A console that keeps what it is told to, at eight in the evening, or later when a recording is there `already`. */
async function evening(already?: Partial<SessionRecording>, edit?: (n: Recorded) => void, name: Name = "swung") {
  let kept: Partial<SessionRecording> | undefined;
  const says = () => (at.now.session = { ...at.now.session, recording: kept });
  const first = night(name, (n) => {
    if (already != null)
      n.session["recording"] = kept = {
        on: true,
        folder: FOLDER,
        since: n.session.time - 600,
        frames: 600,
        solves: 570,
        previews: 24,
        ...already,
      };
    edit?.(n);
  });
  const at = await open(first, {
    answer: {
      "POST /api/record": () => {
        const on = at.told.at(-1)!.endsWith('{"on":true}');
        const fresh_ = { folder: FOLDER, since: at.now.session.time, frames: 0, solves: 0, previews: 0 };
        kept = on ? { ...fresh_, on } : { ...kept, on, ended_reason: "stopped" };
        return says();
      },
      "POST /api/record/raw": () => {
        kept = { ...kept, raw: { wanted: 3, saved: 0 } };
        return says();
      },
    },
  });
  return at;
}

describe("recording what the finder sees", () => {
  it("is switched on where the finder camera is, and off again, and says where it is", async () => {
    const at = await evening();
    await more(FINDER, /^Record What it sees/);
    expect(sheet().getByText(/^It keeps what the finder camera sees/)).toBeTruthy();
    // There is nothing to keep them with yet.
    expect(sheet().queryByText("Full-size pictures")).toBeNull();
    await tap("On");
    // At once, and not when the page next asks how things are.
    expect(sheet().getByText(/No picture has come yet/)).toBeTruthy();
    expect(button("On").getAttribute("aria-pressed")).toBe("true");
    // Once more makes no difference.
    await tap("On");
    await tap("Off");
    expect(sheet().getByText(/there is nothing in it/)).toBeTruthy();
    expect(orders(at)).toEqual(['POST /api/record {"on":true}', 'POST /api/record {"on":false}']);
    await tap("Done");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says so behind the dots and over the live picture for as long as it is on", async () => {
    await evening({});
    const page = await import("../console");
    const { time } = page.getNight().session!;
    await act(async () =>
      page.take({ time, preview_seq: 4, stars: 40, report: { detected: [] } } as unknown as LiveReport),
    );
    expect(screen.getByText(/^Recording the finder/)).toBeTruthy();
    await more(/^Finder camera Recording$/, /^Record On since /);
    await tap("Off");
    expect(sheet().getByText(`recordings/${FOLDER}`)).toBeTruthy();
    await tap("Done");
    expect(screen.queryByText(/recording/)).toBeNull();
    expect(screen.getByText(/^Finder camera, live/)).toBeTruthy();
  });

  it("keeps three pictures in full size, once and not while they come", async () => {
    const at = await evening({});
    await more(FINDER, /^Record/);
    await tap("Keep 3");
    expect((button("0 of 3") as HTMLButtonElement).disabled).toBe(true);
    expect(orders(at)).toEqual(['POST /api/record/raw {"frames":3}']);
  });

  it("offers none while the telescope follows the sky, and says why", async () => {
    await evening({}, (n) => void (n.session["track"] = { wanted: true, state: "tracking" }));
    await more(FINDER, /^Record/);
    expect((button("Keep 3") as HTMLButtonElement).disabled).toBe(true);
    expect(sheet().getByText(/has to stand still/)).toBeTruthy();
  });

  it("takes no second order before the first is answered", async () => {
    const at = await evening({});
    await more(FINDER, /^Record/);
    at.down = "silent";
    await poke(button("Off"));
    for (const name of ["Off", "On", "Keep 3"]) expect((button(name) as HTMLButtonElement).disabled).toBe(true);
  });

  it("says that one ended by itself until somebody has looked at how", async () => {
    await evening(failed);
    await tap("The recording has stopped");
    expect(sheet().getByText(/^It ended because it could not be saved/)).toBeTruthy();
    await tap("Done");
    expect(screen.queryByText("The recording has stopped")).toBeNull();
    // Nor after this phone has dropped the page.
    cleanup();
    await evening(failed);
    await more(FINDER);
    expect(button(/^Record Ended by itself/)).toBeTruthy();
    expect(screen.queryByText("The recording has stopped")).toBeNull();
    // The next one is news again.
    cleanup();
    await evening({ ...failed, folder: "2026-12-23T04-00-00Z" });
    expect(button("The recording has stopped")).toBeTruthy();
  });

  it("says when it will be full once it has seen how fast it fills", async () => {
    const at = await evening({ frames: 600 });
    await more(FINDER, /^Record On since/);
    expect(sheet().getByText(/It ends by itself when it is full\.$/)).toBeTruthy();
    // Each time it asks, ten seconds have gone by and ten more have come.
    at.answer["/api/session"] = () => {
      const s = at.now.session as Recorded["session"] & { recording: SessionRecording; node: Body };
      const recording = { ...s.recording, frames: s.recording.frames + 10 };
      return (at.now.session = { ...s, time: s.time + 10, recording, node: { ...s.node, last_frame_age_s: 0 } });
    };
    const full = (at.now.session["recording"] as SessionRecording).since + 3600;
    const about = `It ends by itself about ${clock(Math.ceil(full / 60) * 60)}.`.replace("\u00a0", " ");
    await waitFor(() => expect(sheet().getByText((words) => words.endsWith(about))).toBeTruthy());
  });

  it("says so as well when the telescope's computer has started again and knows nothing of it", async () => {
    await evening({});
    cleanup();
    await evening();
    await tap("The recording has stopped");
    expect(sheet().getByText(/because the telescope's computer has started again since/)).toBeTruthy();
    expect(sheet().getByText(`recordings/${FOLDER}`)).toBeTruthy();
    await tap("Done");
    expect(screen.queryByText("The recording has stopped")).toBeNull();
    await more(FINDER);
    expect(button(/^Record/).textContent).toContain("No longer on");
    // One that somebody had ended before that is no news.
    cleanup();
    await evening({ folder: "2026-12-23T04-00-00Z" });
    await more(FINDER, /^Record/);
    await tap("Off");
    cleanup();
    await evening();
    expect(screen.queryByText("The recording has stopped")).toBeNull();
  });

  it("says it after what is going on elsewhere, and only while the telescope can be reached", async () => {
    history.replaceState(null, "", "/#choose");
    const at = await evening(failed, undefined, "runStacking");
    expect(button(/^M42: /)).toBeTruthy();
    expect(screen.queryByText("The recording has stopped")).toBeNull();
    await tap("Shoot");
    expect(button("The recording has stopped")).toBeTruthy();
    at.down = true;
    await waitFor(() => expect(headline()).toBe("Can't reach the telescope"), { timeout: 8000 });
    expect(screen.queryByText("The recording has stopped")).toBeNull();
  });

  it("waits with that until the hand is off the focuser", async () => {
    await evening(failed, undefined, "star");
    expect(screen.queryByText("The recording has stopped")).toBeNull();
    await tap("Choose");
    expect(screen.queryByText("The recording has stopped")).toBeNull();
    cleanup();
    await evening(failed, undefined, "focused");
    expect(button("The recording has stopped")).toBeTruthy();
  });

  it("waits for the finder camera's own focuser, too", async () => {
    let focus = { state: "running", since: 1, readings: 0, found: false, history: [], ended: null as string | null };
    const recording = { ...failed, folder: FOLDER, frames: 600 };
    await open(
      night("swung", (n) => void (n.session["recording"] = { ...recording, since: n.session.time - 600 })),
      { answer: { "/api/finder-camera/focus": () => ({ focus }) } },
    );
    await waitFor(() => expect(screen.queryByText("The recording has stopped")).toBeNull());
    await later(1000);
    expect(screen.queryByText("The recording has stopped")).toBeNull();
    focus = { ...focus, state: "ended", ended: "stopped" };
    await waitFor(() => expect(button("The recording has stopped")).toBeTruthy());
  });

  it("puts no second Stop beside it where the screen has one", async () => {
    await evening(failed, undefined, "going");
    expect(button("The recording has stopped")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Stop the telescope" })).toEqual([stop()]);
    // Somewhere else the one beside the line is the only one.
    await tap("Choose");
    expect(screen.getAllByRole("button", { name: "Stop the telescope" })).toHaveLength(1);
  });

  it("leaves the line above the targets to tonight's list", async () => {
    const item = { target: "M81", name: "M81", keep_subs: true, duration_s: 3600, stacked_s: 0, stacked_subs: 0 };
    const T = Date.UTC(2026, 11, 23, 1, 35) / 1000;
    const runs = [{ item: 0, start: T, stacking_from: T + 240, end: T + 3840, until: "share" }];
    history.replaceState(null, "", "/#choose");
    await open(
      night("nextNight", (n) => {
        n.session.time = T;
        n.session["site"] = { lat_deg: 35, lon_deg: -75 };
        n.session["recording"] = {
          on: false,
          ended_reason: "limit",
          folder: FOLDER,
          since: T - 3600,
          frames: 3600,
        } as Body;
      }),
      {
        answer: {
          "/api/imaging/plan": () => ({ state: "ready", by: "chat", items: [item], expected: runs, message: "" }),
        },
      },
    );
    // The wide button leads to that list, until another target is what somebody wants.
    await waitFor(() => expect(button("Tonight's list")).toBeTruthy());
    expect(button("The recording is full")).toBeTruthy();
    await press(screen.getAllByRole("button").find((b) => b.className === "row")!);
    expect(button("Tonight: M81")).toBeTruthy();
    expect(screen.queryByText("The recording is full")).toBeNull();
    await tap("Start");
    expect(button("The recording is full")).toBeTruthy();
  });

  it("says why it cannot be begun", async () => {
    const at = await evening();
    at.refuse.push(["/api/record", 500, "cannot make the recording folder: No space left on device (os error 28)"]);
    await more(FINDER, /^Record/);
    await tap("On");
    expect(sheet().getByRole("alert").textContent).toBe("It can't be saved. Check that the disk has room.");
    expect(button("Off").getAttribute("aria-pressed")).toBe("true");
  });

  it("is not there without a finder camera to keep anything of", async () => {
    await evening(undefined, (n) => void (n.session["node"] = null));
    await more(FINDER);
    expect(screen.queryByRole("button", { name: /^Record/ })).toBeNull();
    expect(button(/^Focus it/)).toBeTruthy();
  });
});
