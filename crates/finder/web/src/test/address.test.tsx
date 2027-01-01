// Links that are about one thing, as the chat hands them out: what each opens, and that the page has one address.
import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fresh, headline, later, night, open, part, passes, tap, type Body, type Recorded } from "./page";

fresh();

/** Somebody taps a link to `path`. It opens what it is about, and the page is at its one address. */
async function link(path: string, first: Recorded, answer: Record<string, () => unknown> = {}) {
  history.replaceState(null, "", path);
  const at = await open(first, { begun: false, answer });
  expect(location.pathname).toBe("/");
  return at;
}
/** Which step of the evening the page is at, and what lies over it. */
const step = () => document.querySelector("nav [aria-current=step]")?.textContent;
const sheet = () => screen.queryByRole("dialog")?.getAttribute("aria-label");

/** The finder camera's own focuser is being turned: somebody began that in the chat. */
const FOCUSING = {
  "/api/finder-camera/focus": () => ({
    focus: { state: "running", since: Date.now() / 1000, readings: 0, found: false, history: [] },
  }),
};
const liningUp = (n: Recorded) =>
  void (n.imaging["align"] = { state: "running", since: n.session.time - 40, exposure_ms: 500, frames: 0 });

describe("a link", () => {
  it("to the page itself opens whatever is on", async () => {
    await link("/", night("runStacking"));
    await waitFor(() => expect(headline()).toBe("4 s left"));
  });

  it("is followed once all of what the console says is in, and not only the first word of each answer", async () => {
    // It is being focused once more, so without that answer it would look ready to photograph.
    const focusing = night("star", (n) => {
      const { steps } = n.setup as { steps: Body[] };
      steps.find((s) => s["id"] === "imaging_focus")!["state"] = "done";
    });
    // The camera's answer is a long one, and comes in piece by piece.
    const slowly = () => {
      const all = JSON.stringify(focusing.imaging);
      const body = new ReadableStream<Uint8Array>({
        start(to) {
          const say = (text: string) => to.enqueue(new TextEncoder().encode(text));
          say(all.slice(0, 40));
          setTimeout(() => (say(all.slice(40)), to.close()), 400);
        },
      });
      return new Response(body);
    };
    await link("/imaging", focusing, { "/api/imaging": slowly });
    await later(600);
    expect(step()).toBe("Focus");
  });

  it("to the start opens that, whatever is on", async () => {
    await link("/start", night("runStacking"));
    await waitFor(() => expect(step()).toBe("Start"));
  });

  it("to the settings opens what is behind the dots", async () => {
    await link("/settings", night("runStacking"));
    await waitFor(() => expect(sheet()).toBe("More"));
    expect(headline()).toBe("4 s left");
  });

  it("to the setup opens the lining up of an eyepiece that isn't lined up yet", async () => {
    await link("/setup", night("there"));
    await waitFor(() => expect(headline()).toBe("Line up the eyepiece"));
  });

  it.each<[string, Recorded]>([
    ["has a camera", night("focused")],
    ["has not been said what it is for", night("noKind")],
    ["has a part missing", night("swung", (n) => part(n, "mount", "down"))],
    [
      "is lined up",
      night("swung", (n) => {
        const { steps } = n.setup as { steps: Body[] };
        steps.find((s) => s["id"] === "line_up")!["state"] = "done";
      }),
    ],
  ])("to the setup opens the start of a night that %s", async (_, first) => {
    await link("/setup", first);
    await waitFor(() => expect(step()).toBe("Start"));
  });

  it("to the camera opens what has it", async () => {
    await link("/imaging", night("runFocusPause"));
    await waitFor(() => expect(headline()).toBe("Focus not measured yet"));
  });

  it("to the camera opens the finder's lining up while that has it", async () => {
    await link("/imaging", night("focused", liningUp));
    await waitFor(() => expect(sheet()).toBe("Line up the finder"));
  });

  it("to the camera opens its focus first, and once that is done what it sees", async () => {
    await link("/imaging", night("found"));
    await waitFor(() => expect(step()).toBe("Focus"));
  });

  it("to the camera opens what it sees once it is focused", async () => {
    await link("/imaging", night("focused"));
    await waitFor(() => expect(step()).toBe("Shoot"));
  });

  // The check is running, and the camera is not focused yet, or is.
  const checking = (n: Recorded) => {
    if (n.imaging["focus"] != null) delete (n.imaging["focus"] as Body)["aid"];
    n.imaging["collimation"] = {
      state: "running",
      since: n.session.time - 40,
      exposure_ms: 100,
      photos: 0,
      reading: "starting",
      side: "first",
      good_within_mm: 1,
    };
  };
  it("to the camera opens the collimation check while it runs, before the camera is focused", async () => {
    await link("/imaging", night("found", checking));
    await waitFor(() => expect(headline()).toBe("Looking for the star"));
  });

  it("to the camera opens the collimation check while it runs, on a focused camera", async () => {
    await link("/imaging", night("focused", checking));
    await waitFor(() => expect(headline()).toBe("Looking for the star"));
  });

  it("to the camera opens what it sees once a collimation check that has ended is over", async () => {
    await link(
      "/imaging",
      night("focused", (n) => {
        n.imaging["collimation"] = {
          state: "ended",
          since: n.session.time - 300,
          exposure_ms: 100,
          photos: 12,
          reading: "settled",
          side: "both",
          good_within_mm: 1,
          ended_reason: "stopped",
        };
      }),
    );
    await waitFor(() => expect(step()).toBe("Shoot"));
  });

  it("to the finder's tools opens its focusing while that is on", async () => {
    await link("/tools", night("focused"), FOCUSING);
    await waitFor(() => expect(headline()).toBe("Finding a star"));
    expect(sheet()).toBeUndefined();
  });

  it("to the finder's tools opens its lining up while that is on", async () => {
    await link("/tools", night("focused", liningUp));
    await waitFor(() => expect(sheet()).toBe("Line up the finder"));
  });

  it("to the finder's tools opens the finder's own page otherwise", async () => {
    await link("/tools", night("focused"));
    await waitFor(() => expect(sheet()).toBe("Finder camera"));
  });

  it("keeps what stands behind the question mark, and the place on the page", async () => {
    await link("/imaging?pair_retry=1#choose/NGC%201976", night("focused"));
    expect(location.search).toBe("?pair_retry=1");
    await waitFor(() => expect(headline()).toBe("Orion Nebula M42"));
    await later(200);
    expect(headline()).toBe("Orion Nebula M42");
  });

  it("is followed once, and not when somebody has gone elsewhere before the telescope's computer has said how things are", async () => {
    let say = () => {};
    const slow = new Promise<{ focus: null }>((then) => (say = () => then({ focus: null })));
    const at = await link("/tools", night("focused"), { "/api/finder-camera/focus": () => slow });
    await waitFor(() => expect(step()).toBeDefined());
    await tap("Focus");
    say();
    await passes(at, 3);
    expect(sheet()).toBeUndefined();
    expect(step()).toBe("Focus");
  });
});
