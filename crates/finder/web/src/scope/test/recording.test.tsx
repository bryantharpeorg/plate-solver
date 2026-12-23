// Keeping what the finder camera sees: switched on in the menu, and told of where it matters.
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LiveReport, SessionRecording } from "../../api";
import { button, fresh, night, open, tap, type Body, type Recorded } from "./page";

fresh();
beforeEach(() => vi.stubGlobal("scrollTo", () => {}));

const FOLDER = "2026-12-23T02-12-00Z";
const sheet = () => within(screen.getByRole("dialog"));
const menu = async (row: RegExp) => {
  await tap("More");
  await tap(row);
};
const orders = (at: { told: string[] }) => at.told.filter((t) => t.includes("/api/record"));

/** A console that keeps what it is told to, at eight in the evening, or later when a recording is there `already`. */
async function evening(already?: Partial<SessionRecording>, edit?: (n: Recorded) => void) {
  let kept: Partial<SessionRecording> | undefined;
  const says = () => (at.now.session = { ...at.now.session, recording: kept });
  const first = night("swung", (n) => {
    if (already != null)
      n.session["recording"] = kept = {
        on: true,
        folder: FOLDER,
        since: n.session.time - 600,
        frames: 600,
        solves: 570,
        previews: 120,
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
  it("is switched on in the menu, and off again, and says where it is", async () => {
    const at = await evening();
    await menu(/^Recording What the finder sees/);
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

  it("says so in the menu and over the live picture for as long as it is on", async () => {
    await evening({});
    const page = await import("../console");
    const { time } = page.getNight().session!;
    await act(async () =>
      page.take({ time, preview_seq: 4, stars: 40, report: { detected: [] } } as unknown as LiveReport),
    );
    expect(screen.getByText(/^Recording the finder/)).toBeTruthy();
    await menu(/^Recording On since /);
    await tap("Off");
    expect(sheet().getByText(`recordings/${FOLDER}`)).toBeTruthy();
    await tap("Done");
    expect(screen.queryByText(/recording/)).toBeNull();
    expect(screen.getByText(/^Finder camera, live/)).toBeTruthy();
  });

  it("keeps three pictures in full size, once and not while they come", async () => {
    const at = await evening({});
    await menu(/^Recording/);
    await tap("Keep 3");
    expect((button("0 of 3") as HTMLButtonElement).disabled).toBe(true);
    expect(orders(at)).toEqual(['POST /api/record/raw {"frames":3}']);
  });

  it("offers none while the telescope follows the sky, and says why", async () => {
    await evening({}, (n) => void (n.session["track"] = { wanted: true, state: "tracking" }));
    await menu(/^Recording/);
    expect((button("Keep 3") as HTMLButtonElement).disabled).toBe(true);
    expect(sheet().getByText(/has to stand still/)).toBeTruthy();
  });

  it("says that one ended by itself until somebody has looked at how", async () => {
    const failed = { on: false, ended_reason: "write_failed" } as const;
    await evening(failed);
    await tap("The recording has stopped");
    expect(sheet().getByText(/^It ended because it could not be saved/)).toBeTruthy();
    await tap("Done");
    expect(screen.queryByText("The recording has stopped")).toBeNull();
    // Nor after this phone has dropped the page.
    cleanup();
    await evening(failed);
    await tap("More");
    expect(button(/^Recording Ended by itself/)).toBeTruthy();
    expect(screen.queryByText("The recording has stopped")).toBeNull();
    // The next one is news again.
    cleanup();
    await evening({ ...failed, folder: "2026-12-23T04-00-00Z" });
    expect(button("The recording has stopped")).toBeTruthy();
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
    await waitFor(() => expect(button("Tonight: M81")).toBeTruthy());
    expect(screen.queryByText("The recording is full")).toBeNull();
    await tap("Start");
    expect(button("The recording is full")).toBeTruthy();
  });

  it("says why it cannot be begun", async () => {
    const at = await evening();
    at.refuse.push(["/api/record", 409, "this console has no recordings folder"]);
    await menu(/^Recording/);
    await tap("On");
    expect(sheet().getByRole("alert").textContent).toBe("This console has no recordings folder.");
    expect(button("Off").getAttribute("aria-pressed")).toBe("true");
  });

  it("is not there without a finder camera to keep anything of", async () => {
    await evening(undefined, (n) => void (n.session["node"] = null));
    await tap("More");
    expect(screen.queryByRole("button", { name: /^Recording/ })).toBeNull();
    expect(screen.getByRole("link", { name: /^All the controls/ })).toBeTruthy();
  });
});
