// The line above the sheet: when something goes wrong with a part that nobody is looking at.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clock } from "../words";
import {
  button,
  fresh,
  headline,
  more,
  night,
  open,
  part,
  passes,
  press,
  stop,
  tap,
  type Body,
  type Name,
  type Recorded,
} from "./page";

fresh();
beforeEach(() => vi.stubGlobal("scrollTo", () => {}));

const strip = () => document.querySelector<HTMLElement>(".away button");
const says = () => strip()?.textContent ?? null;
const dots = () => screen.getByRole("button", { name: /^More/ }).getAttribute("aria-label");
const on = () => screen.queryByRole("dialog")?.getAttribute("aria-label") ?? null;

const OFF = "Not answering · check its power and its cable";
const mount = (state: "up" | "down") => (n: Recorded) => {
  part(n, "mount", state, state === "up" ? "Connected" : OFF);
  n.session["mount"] = { ...(n.session["mount"] as Body), connected: state === "up" };
};
/** The mount goes silent while somebody does something else. */
async function silent(name: Name = "focused") {
  const at = await open(night(name));
  await passes(at, 5, mount("down"));
  return at;
}

describe("when a part goes silent", () => {
  it("says so in a line that leads to its page, once that has lasted", async () => {
    const at = await silent();
    // A cable that was touched is no reason to call anybody.
    expect(says()).not.toBe("The mount doesn't answer");
    await passes(at, 25);
    expect(says()).toBe("The mount doesn't answer");
    // What the screen itself is about stays as it is.
    expect(headline()).toBe("Orion Nebula M42");
    await press(strip()!);
    expect(on()).toBe("Mount");
    expect(
      within(screen.getByRole("dialog")).getByText(
        "It doesn't answer. Is its 12 V on? Then check the USB cable. It keeps trying by itself.",
      ),
    ).toBeTruthy();
  });

  it("leaves only a mark once somebody has been told, and says it again after it was over", async () => {
    const at = await silent();
    await passes(at, 25);
    expect(dots()).toBe("More");
    await press(strip()!);
    await tap("Done");
    expect(says()).toBeNull();
    expect(dots()).toBe("More. Mount: not answering");
    await passes(at, 600);
    expect(says()).toBeNull();

    await passes(at, 10, mount("up"));
    expect(dots()).toBe("More");
    // A contact that comes and goes is still the same trouble.
    await passes(at, 10, mount("down"));
    await passes(at, 25);
    expect(says()).toBeNull();
    expect(dots()).toBe("More. Mount: not answering");

    await passes(at, 10, mount("up"));
    await passes(at, 90);
    await passes(at, 10, mount("down"));
    await passes(at, 25);
    expect(says()).toBe("The mount doesn't answer");
  });

  it("is remembered by the phone, for a page that is opened again", async () => {
    const at = await silent();
    await passes(at, 25);
    await press(strip()!);
    await tap("Done");
    const { off } = JSON.parse(localStorage.getItem("finder.said")!) as { off: Record<string, number> };
    expect(Object.keys(off)).toEqual(["mount"]);
    expect(at.told).toEqual([]);
  });

  it("is told in its own row on the first screen, and by nothing above it", async () => {
    const at = await open(night("focused"), { begun: false });
    await passes(at, 5, mount("down"));
    await passes(at, 25);
    expect(headline()).toBe("Mount not answering");
    expect(says()).toBeNull();
  });

  it("keeps Stop beside it while the telescope moves", async () => {
    const at = await open(night("focused"));
    await passes(at, 5, (n) => {
      part(n, "finder_camera", "down", "No frame for 40 s · check its cable");
      n.session["axis_move"] = { state: "moving" };
      n.session["motion"] = { by: "mcp", tool: "move_axis", since: n.session.time };
    });
    expect(says()).toBe("The telescope is moving");
    expect(stop()).not.toBeNull();
    await passes(at, 25);
    expect(says()).toBe("No pictures from the finder");
    expect(stop()).not.toBeNull();
  });
});

describe("a finger on the picture", () => {
  const picture = () => document.querySelector(".window")!;
  const touch = (type: "pointerDown" | "pointerUp") => act(async () => void fireEvent[type](picture()));

  it("has nothing change under it: the line waits until it is lifted", async () => {
    const at = await silent();
    const before = says();
    await touch("pointerDown");
    await passes(at, 25);
    expect(says()).toBe(before);
    await touch("pointerUp");
    expect(says()).toBe("The mount doesn't answer");
  });

  it("does not hold on to a line for ever when it is taken by the browser", async () => {
    const at = await silent();
    await touch("pointerDown");
    await passes(at, 25);
    await act(async () => void fireEvent.pointerCancel(picture()));
    expect(says()).toBe("The mount doesn't answer");
  });
});

describe("tonight's list, left on when somebody changed to an eyepiece", () => {
  const LIST = "/api/imaging/plan";
  const waiting = (n: Recorded, ...names: string[]) => ({
    state: "running",
    by: "mcp",
    items: names.map((name) => ({
      target: name,
      name,
      duration_s: 7200,
      stacked_s: 0,
      stacked_subs: 0,
      runs: 0,
      failures: 0,
      saved_runs: [],
      done: false,
    })),
    alerts: [],
    current: null,
    rest: { alt_deg: 45, az_deg: 180 },
    rest_at_end: true,
    next: { at: n.session.time + 4 * 3600 },
    night: null,
    expected: [],
  });

  it("is said with its hour, and ended only by somebody who says so", async () => {
    const first = night("swung");
    let plan: Body | null = waiting(first, "M42", "M45");
    const at = await open(first, {
      answer: {
        [LIST]: () => plan,
        [`POST ${LIST}/stop`]: () => (plan = { ...plan!, state: "ended", current: null, next: null }),
      },
    });
    const hour = clock(first.session.time + 4 * 3600);
    await waitFor(() => expect(says()).toBe(`The list starts at ${hour}`));
    await press(strip()!);
    expect(on()).toBe("End tonight's list?");
    expect(screen.getByRole("dialog").textContent).toContain(`At ${hour} it would move and photograph by itself.`);
    await tap("Leave it");
    expect(at.told).toEqual([]);

    await press(strip()!);
    await tap("End it");
    // Nobody asked for the telescope to be put away as well.
    expect(at.told).toEqual([`POST ${LIST}/stop {"rest":false}`]);
    await waitFor(() => expect(says()).toBeNull());
  });

  it("goes by its target where it has only one", async () => {
    const first = night("swung");
    await open(first, { answer: { [LIST]: () => waiting(first, "M42") } });
    await waitFor(() => expect(says()).toBe(`M42 starts at ${clock(first.session.time + 4 * 3600)}`));
    await press(strip()!);
    expect(on()).toBe("End M42?");
  });

  it("is nothing out of the way on a night with the camera, which is about that list", async () => {
    const first = night("focused");
    await open(first, { answer: { [LIST]: () => waiting(first, "M42", "M45") } });
    await waitFor(() => expect(document.querySelector(".steps [aria-current]")!.textContent).toBe("Shoot"));
    expect(says()).toBeNull();
  });
});

describe("the telescope that moves by itself", () => {
  it("leads to the mount's page, which says what it does", async () => {
    await open(
      night("focused", (n) => {
        n.session["axis_move"] = { state: "moving" };
        n.session["motion"] = { by: "mcp", tool: "move_axis", since: n.session.time };
        n.session["mount"] = { ...(n.session["mount"] as Body), moving: true };
      }),
    );
    expect(says()).toBe("The telescope is moving");
    await press(strip()!);
    expect(on()).toBe("Mount");
    expect(button("Done")).toBeTruthy();
  });

  it("is said by nothing else where the screen itself is about the move", async () => {
    await open(night("going"));
    expect(headline()).toBe("Moving to M42");
    expect(says()).toBeNull();
    await more();
    expect(says()).toBeNull();
  });
});
