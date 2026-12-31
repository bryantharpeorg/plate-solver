// The telescope's parts behind the dots: how each of them is, what to do about it, and what is asked of the console then.
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  button,
  fresh,
  headline,
  later,
  more,
  night,
  open,
  part,
  passes,
  press,
  tap,
  type Body,
  type Recorded,
} from "./page";

fresh();
beforeEach(() => vi.stubGlobal("scrollTo", () => {}));

const sheet = () => within(screen.getByRole("dialog"));
const on = () => screen.queryByRole("dialog")?.getAttribute("aria-label") ?? null;
/** What the sheet says under its title. */
const line = () => document.querySelector(".over .said, .over h2 + *")?.textContent ?? null;
const fields = () => sheet().getAllByRole("textbox") as HTMLInputElement[];
const type = (field: HTMLInputElement, value: string) =>
  act(async () => void fireEvent.change(field, { target: { value } }));
/** On the sheet, or on the page where nothing lies over that. */
const refused = () => [...document.querySelectorAll("[role=alert]")].at(-1)?.textContent ?? null;
/** The questions that every page asks by itself are left out. */
const told = (at: { told: string[] }) => at.told;

const SILENT = "Not connected · check that scope-node is running";
const eyepiece = (n: Recorded) => void (n.setup["kind"] = n.session["session_kind"] = "visual");
const settings = (n: Recorded, change: Body) => void Object.assign(n.imaging["settings"] as Body, change);

describe("behind the dots", () => {
  it("is the light, each part with how it is, and Stop", async () => {
    await open(night("focused"));
    await more();
    const doors = [...document.querySelectorAll(".over .door")].map((d) => d.textContent!.replace(/\s+/g, " ").trim());
    expect(doors).toEqual([
      "Telescope computer Ready",
      "Mount Ready",
      "Finder camera 31 stars",
      "Camera 20 °C, not cooled",
    ]);
    expect(sheet().getByRole("button", { name: /^Stop the telescope/ })).toBeTruthy();
    expect(sheet().getByRole("group", { name: "Red light" })).toBeTruthy();
    // What can be done about the camera is on its page. Here the row says how it is, like the others.
    const camera = sheet().getByRole("button", { name: /^Camera/ });
    expect(camera.querySelector(".sr")).toBeNull();
    expect(camera.querySelector("svg")).toBeTruthy();
  });

  it.each([[/^Telescope computer/], [/^Mount/], [/^Mount/, /^Place/], [/^Finder camera/], [/^Camera/]])(
    "has Stop in one press while it moves, also at %s",
    async (...doors) => {
      const at = await open(night("runSlewing"));
      await more(...doors);
      await press(sheet().getByRole("button", { name: "Stop the telescope" }));
      expect(told(at)).toEqual(["POST /api/stop"]);
      // What has come of it is on the page.
      expect(on()).toBeNull();
    },
  );

  it("has nothing to stop at its parts while it only follows", async () => {
    await open(night("there"));
    await more(/^Mount/);
    expect(sheet().queryByRole("button", { name: "Stop the telescope" })).toBeNull();
    expect(sheet().getByRole("button", { name: "Done" })).toBeTruthy();
  });

  it("goes back from the red light to the one that was chosen before", async () => {
    localStorage.setItem("finder.light", "dark");
    localStorage.setItem("finder.night", "true");
    await open(night("focused"));
    await more();
    await press(within(sheet().getByRole("group", { name: "Red light" })).getByRole("button", { name: "Off" }));
    const picked = within(sheet().getByRole("group", { name: "Screen" })).getByRole("button", { pressed: true });
    expect(picked.textContent).toBe("Dark");
    expect(localStorage.getItem("finder.light")).toBe("dark");
  });

  it("has no camera on a night with an eyepiece", async () => {
    await open(night("swung"));
    await more();
    expect(sheet().queryByRole("button", { name: /^Camera/ })).toBeNull();
    expect(sheet().getByRole("button", { name: /^Finder camera/ })).toBeTruthy();
  });

  it("is only the light and Stop while the console doesn't answer", async () => {
    const at = await open(night("focused"));
    at.down = true;
    await waitFor(() => expect(headline()).toMatch(/reach/), { timeout: 9000 });
    await more();
    expect(document.querySelectorAll(".over .door")).toHaveLength(0);
    expect(sheet().getByRole("button", { name: /^Stop the telescope/ })).toBeTruthy();
  });
});

describe("the telescope's computer", () => {
  it("has at its foot what a chat has to be told, and which version it runs", async () => {
    const urls = ["http://localhost:8080/mcp", "http://192.168.1.20:8080/mcp"];
    await open(night("focused"), { answer: { "/api/mcp": () => ({ enabled: true, local_only: false, urls }) } });
    await more(/^Telescope computer/);
    await waitFor(() => expect(sheet().getByText(urls[1]!)).toBeTruthy());
    expect(sheet().getByText(/It asks for the page's code\./)).toBeTruthy();
    expect(sheet().getByText("Version 0.1.0")).toBeTruthy();
    // Nothing is wrong with where it is.
    expect(sheet().queryByRole("button", { name: /address or code/ })).toBeNull();
  });

  it("can be told where it is now, once it no longer answers, and keeps the code it had", async () => {
    const at = await open(
      night("focused", (n) => {
        part(n, "scope_node", "down", SILENT);
        n.session["node"] = { ...(n.session["node"] as Body), address: "192.168.1.20:50051", token_set: true };
      }),
    );
    await more(/^Telescope computer/, "Its address or code has changed");
    const [address, code] = fields();
    // The number after the colon is always the same, and nobody has to read it.
    expect([address!.value, code!.value, code!.placeholder]).toEqual(["192.168.1.20", "", "As before"]);
    await type(address!, "the kitchen table");
    await tap("Connect");
    expect(refused()).toBe("Give its number or its name, like 192.168.1.20.");
    expect(told(at)).toEqual([]);

    await type(address!, " http://192.168.1.44/ ");
    await tap("Connect");
    expect(told(at)).toEqual(['PUT /api/session {"node":{"address":"192.168.1.44:50051"}}']);
    expect(on()).toBe("Telescope computer");
  });

  it("is told a new code only with one typed", async () => {
    const at = await open(night("focused", (n) => part(n, "scope_node", "down", SILENT)));
    await more(/^Telescope computer/, "Its address or code has changed");
    const [address, code] = fields();
    await type(address!, "telescope.local:6000");
    await type(code!, " abc123 ");
    await tap("Connect");
    expect(told(at)).toEqual(['PUT /api/session {"node":{"address":"telescope.local:6000","token":"abc123"}}']);
  });

  it("asks for the code where it never had one, for without that nobody would try", async () => {
    const at = await open(night("focused", (n) => part(n, "scope_node", "down", SILENT)));
    await more(/^Telescope computer/, "Its address or code has changed");
    await type(fields()[0]!, "192.168.1.44");
    await tap("Connect");
    expect(refused()).toBe("It needs the code too.");
    expect(told(at)).toEqual([]);
    expect(on()).toBe("The telescope's computer");
  });

  it("stays where it is while the console refuses, with why, and what was typed", async () => {
    const at = await open(night("focused", (n) => part(n, "scope_node", "down", SILENT)));
    at.refuse.push(["/api/session", 400, "node: that address is not one"]);
    await more(/^Telescope computer/, "Its address or code has changed");
    await type(fields()[0]!, "192.168.1.44");
    await type(fields()[1]!, "abc123");
    await tap("Connect");
    expect(refused()).toMatch(/address/);
    expect(fields()[0]!.value).toBe("192.168.1.44");
  });

  const refusals: [string, string, string, string][] = [
    ["Focus it", "focused", "/api/finder-camera/focus", "the scope node is not connected"],
    ["Line up the finder", "focused", "/api/imaging/align", "the scope node is not connected"],
    ["Photograph M42", "focused", "/api/imaging/run", "the scope node is not connected"],
    ["Go to M42", "swung", "/api/goto", "no mount is connected"],
  ];
  it.each(refusals)("is what stands in the way of %s while it is silent, whatever that wanted first", async (...of) => {
    const [name, when, path, error] = of;
    for (const [address, why] of [
      ["192.168.1.20:50051", /^Can't reach the telescope's computer\. Is it switched on\?/],
      ["127.0.0.1:50051", /^Can't find the finder camera\. Check its cable\./],
    ] as const) {
      const main = name.endsWith("M42");
      history.replaceState(null, "", main ? "/#choose/M42" : "/");
      const at = await open(
        night(when as "focused", (n) => {
          part(n, "scope_node", "down", SILENT);
          n.session["node"] = { ...(n.session["node"] as Body), connected: false, address };
        }),
      );
      at.refuse.push([path, 409, error]);
      await passes(at, 15);
      if (main) await tap(name);
      else await more(/^Finder camera/, new RegExp(`^${name}`));
      await waitFor(() => expect(refused()).toMatch(why));
      expect(told(at).at(-1)).toContain(path);
      cleanup();
    }
  });

  it("lists what is the matter inside it, with what to do", async () => {
    await open(night("focused", (n) => part(n, "indi", "down", "Not answering · check that indiserver is running")));
    await more(/^Telescope computer/);
    expect(document.querySelector(".over .fault")!.textContent).toMatch(/camera software/i);
  });
});

describe("the mount", () => {
  const RESET = 'POST /api/model/reset {"what":"night"}';
  const [UP, RIGHT] = ["up", "right"].map(
    (way) => `POST /api/mount/nudge {"direction":"${way}","step":"coarse","view":"mount"}`,
  );
  const found = (n: Recorded) => (n.session["model"] = { syncs: 1, epoch: 2, ia: 1, ie: 1, rms_arcsec: 0, needs: 19 });

  it("finds itself again once its base was moved, from a step up and one to the right", async () => {
    const at = await open(night("focused"));
    at.answer["POST /api/model/reset"] = () => {
      at.now.session["model"] = undefined;
      return at.now.session;
    };
    await more(/^Mount/, /^I moved the base/);
    expect(on()).toBe("Was the base moved or levelled?");
    // Nothing happens before somebody has said yes.
    expect(told(at)).toEqual([]);
    await tap("Start over");
    await waitFor(() => expect(told(at)).toEqual([UP, RIGHT, RESET]));
    await waitFor(() => expect(line()).toBe("It is finding itself again."));
    // What it once learned of how the mount is built stays, and says nothing of where it points.
    await passes(at, 2, (n) => (n.session["model"] = { syncs: 0, epoch: 2, rms_arcsec: 0, needs: 0, fixed: {} }));
    await later(600);
    expect(line()).toBe("It is finding itself again.");
    await passes(at, 2, found);
    await waitFor(() => expect(line()).not.toBe("It is finding itself again."));
    expect(refused()).toBeNull();
  });

  it("forgets nothing when it does not even make the first step", async () => {
    const at = await open(night("focused"));
    at.refuse.push(["/api/mount/nudge", 409, "the mount is not connected"]);
    await more(/^Mount/, /^I moved the base/);
    await tap("Start over");
    await waitFor(() => expect(refused()).not.toBeNull());
    expect(told(at)).toEqual([UP]);
  });

  it("says so when it can't see the stars to find itself by", async () => {
    const at = await open(night("focused"));
    at.answer["POST /api/model/reset"] = () => {
      at.now.session["model"] = undefined;
      return at.now.session;
    };
    await more(/^Mount/, /^I moved the base/);
    await tap("Start over");
    await waitFor(() => expect(told(at)).toContain(RESET));
    const real = performance.now.bind(performance);
    vi.spyOn(performance, "now").mockImplementation(() => real() + 11_000);
    await waitFor(() => expect(refused()).toMatch(/^It can't see the stars\./));
    vi.restoreAllMocks();
  });

  it("lets go of the sky first when the last move went wrong, because the console would refuse the steps", async () => {
    const wrong = (error_arcsec: number) => ({
      state: "failed",
      correction: 0,
      error_arcsec,
      reason:
        "the azimuth axis turned 156.0° but the telescope moved 22.0°: check the mount for a snag or a slipping clutch",
      target_id: "NGC 1976",
    });
    const at = await open(
      night("there", (n) => {
        n.session["goto"] = wrong(18000);
        n.session["track"] = { ...(n.session["track"] as Body), state: "armed", wanted: true };
        n.session["mount"] = { ...(n.session["mount"] as Body), moving: false };
      }),
    );
    expect(headline()).toMatch(/^Didn't reach M42/);
    // One more try, which comes out the same.
    await passes(
      at,
      5,
      (n) => (n.session["goto"] = { ...wrong(0), state: "slewing", reason: null, error_arcsec: null }),
    );
    await passes(at, 20, (n) => (n.session["goto"] = wrong(18000)));
    expect(headline()).toMatch(/^It came out 5\.0° off again/);
    at.answer["POST /api/track"] = () => {
      at.now.session["track"] = { ...(at.now.session["track"] as Body), state: "off", wanted: false };
      return at.now.session;
    };
    await tap("I moved the base");
    await tap("Start over");
    await waitFor(() => expect(told(at)).toEqual(['POST /api/track {"on":false}', UP, RIGHT, RESET]));
  });

  it("is not offered as moved while it follows something, or a photo is under way", async () => {
    await open(night("runStacking"));
    await more(/^Mount/);
    expect(sheet().queryByRole("button", { name: /^I moved the base/ })).toBeNull();
    expect(sheet().getByRole("button", { name: /^Place/ })).toBeTruthy();
  });

  it("can swing across the sky while nothing else is going on", async () => {
    await open(night("focused"));
    await more(/^Mount/);
    expect(sheet().getByRole("button", { name: /^Sharpen GoTo/ })).toBeTruthy();
  });

  it("shows the page and its Stop as soon as it swings", async () => {
    const at = await open(night("focused"));
    at.answer["POST /api/model/second-sync"] = () => (at.now.session = night("going").session);
    await more(/^Mount/);
    await press(sheet().getByRole("button", { name: /^Sharpen GoTo/ }));
    await tap("Swing");
    await waitFor(() => expect(on()).toBeNull());
    expect(told(at)).toEqual(["POST /api/model/second-sync"]);
    expect(document.querySelector(".act .stop")).toBeTruthy();
  });

  it("stays where the swing was asked for if there is none, and says why", async () => {
    const at = await open(night("focused"));
    at.refuse.push(["/api/model/second-sync", 409, "the Sun is up"]);
    await more(/^Mount/);
    await press(sheet().getByRole("button", { name: /^Sharpen GoTo/ }));
    await tap("Swing");
    await waitFor(() => expect(refused()).not.toBeNull());
    expect(on()).toBe("Mount");
  });

  it("offers no swing while a photograph is under way, for that would end it", async () => {
    await open(night("runStacking"));
    await more(/^Mount/);
    expect(sheet().queryByRole("button", { name: /^Sharpen GoTo/ })).toBeNull();
  });

  it("goes as low as the place allows, which is saved with it", async () => {
    const at = await open(night("focused", (n) => void (n.session["site"] = { lat_deg: 40.1, lon_deg: -75.2 })));
    await more(/^Mount/, /^Place/);
    expect(sheet().getByText("15°")).toBeTruthy();
    await tap("Higher");
    await tap("Higher");
    await tap("Save this place");
    expect(told(at)).toEqual(['PUT /api/session {"site":{"lat_deg":40.1,"lon_deg":-75.2},"min_alt_deg":25}']);
  });

  it("is not made to go higher than what it follows, for that would end it at once", async () => {
    await open(night("there"));
    await more(/^Mount/, /^Place/);
    expect(sheet().getByText("Not higher while it follows M42.")).toBeTruthy();
    expect((button("Higher") as HTMLButtonElement).disabled).toBe(true);
    await tap("Lower");
    // Back to where it was is no higher.
    expect((button("Higher") as HTMLButtonElement).disabled).toBe(false);
  });

  it("can be left out of a night that it doesn't answer on", async () => {
    const at = await open(
      night("swung", (n) => part(n, "mount", "down", "Not answering · check its power and its cable")),
    );
    await passes(at, 40);
    await more(/^Mount/);
    expect(line()).toMatch(/Is its 12 V on\? Then check the USB cable\. It keeps trying by itself/);
    await press(sheet().getByRole("button", { name: /^Push it by hand tonight/ }));
    expect(told(at)).toEqual(['POST /api/setup/steps/equipment {"action":"push_to_only"}']);
  });
});

describe("the finder camera", () => {
  it("shows what it sees, for as long as its page is on top", async () => {
    await open(night("focused"));
    await more();
    expect(document.querySelector(".app")!.hasAttribute("data-mute")).toBe(false);
    await press(sheet().getByRole("button", { name: /^Finder camera/ }));
    expect(document.querySelector(".app")!.hasAttribute("data-mute")).toBe(true);
    expect(
      document.querySelector(".window [aria-label*='finder camera'], .window [alt*='finder camera']"),
    ).not.toBeNull();
    await tap("Done");
    expect(document.querySelector(".app")!.hasAttribute("data-mute")).toBe(false);
  });

  it("goes back to setting itself, each thing that was set by hand", async () => {
    const at = await open(
      night("focused", (n) => void (n.session["camera_settings"] = { exposure_ms: 800, gain: "auto", sigma: 5 })),
    );
    await more(/^Finder camera/);
    expect(sheet().getByText("exposure 800 ms, threshold 5")).toBeTruthy();
    await tap("Automatic");
    expect(told(at)).toEqual([
      "DELETE /api/overrides/finder_camera.exposure_ms",
      "DELETE /api/overrides/finder_camera.sigma",
    ]);
  });

  it("is lined up with the eyepiece only where there is one", async () => {
    await open(night("focused"));
    await more(/^Finder camera/);
    expect(sheet().queryByRole("button", { name: /^Line up the eyepiece/ })).toBeNull();
  });

  it("is lined up from here on a night with an eyepiece", async () => {
    await open(night("swung", eyepiece));
    await more(/^Finder camera/, /^Line up the eyepiece/);
    expect(on()).toBeNull();
    expect(document.querySelector(".steps [aria-current]")?.textContent).toMatch(/Align/);
  });
});

describe("the camera", () => {
  it("asks before it uses the whole sensor again, or photographs at full size", async () => {
    const at = await open(
      night("focused", (n) => settings(n, { roi: { x: 0, y: 0, width: 800, height: 600 }, binning: 2 })),
    );
    await more(/^Camera/);
    await tap("Use all of it");
    expect(on()).toBe("Use the whole sensor?");
    await tap("Leave it");
    expect(told(at)).toEqual([]);
    await tap("Use all of it");
    await tap("Use all of it");
    await tap("Full size");
    await tap("Full size");
    expect(told(at)).toEqual(['PUT /api/imaging/settings {"roi":null}', 'PUT /api/imaging/settings {"binning":1}']);
  });

  it("has neither while all of it is used", async () => {
    await open(night("focused"));
    await more(/^Camera/);
    expect(sheet().queryByRole("button", { name: "Use all of it" })).toBeNull();
    expect(sheet().queryByRole("button", { name: "Full size" })).toBeNull();
  });

  it("does not change them in the middle of a photograph", async () => {
    await open(night("runStacking", (n) => settings(n, { roi: { x: 0, y: 0, width: 800, height: 600 }, binning: 2 })));
    await more(/^Camera/);
    // How it is set can be read, and is nothing to press now.
    expect((button("Use all of it") as HTMLButtonElement).disabled).toBe(true);
    expect((button("Full size") as HTMLButtonElement).disabled).toBe(true);
  });

  it("uses all of it again while a list waits to try a refused photograph again", async () => {
    const why = "the imaging camera has a region of interest set: clear it before an imaging run";
    const item = { stacked_s: 0, stacked_subs: 0, runs: 0, failures: 0, done: false, short: false, until_set: true };
    // A list of one is a photograph like any other on the page.
    for (const names of [["M42"], ["M42", "M45"]])
      for (const refused of [true, false]) {
        const first = night("focused", (n) => settings(n, { roi: { x: 0, y: 0, width: 800, height: 600 } }));
        const { time } = first.session;
        const plan = {
          state: "running",
          by: "page",
          items: names.map((name) => ({ target: name, name, ...item })),
          current: null,
          rest: { alt_deg: 16, az_deg: 0 },
          rest_at_end: true,
          next: refused ? { at: time + 60 } : null,
          night: { end: time + 9 * 3600, sunrise: time + 10 * 3600 },
          expected: [],
          disk: { need_bytes: 9e9, free_bytes: 9e11 },
          alerts: [],
          message: refused
            ? `The next imaging run was refused: ${why}; it is tried again every minute for up to five minutes.`
            : "Imaging plan running.",
          ended: null,
        };
        const at = await open(first, { answer: { "/api/imaging/plan": () => plan } });
        if (refused) await waitFor(() => expect(document.body.textContent).toContain("Change that under Camera."));
        await more(/^Camera/);
        await waitFor(() => expect((button("Use all of it") as HTMLButtonElement).disabled).toBe(!refused));
        if (refused) {
          await tap("Use all of it");
          await tap("Use all of it");
          expect(told(at)).toEqual(['PUT /api/imaging/settings {"roi":null}']);
        }
        cleanup();
        history.replaceState(null, "", "/");
      }
  });

  it("is focused from the start again after a change in the light's way", async () => {
    const at = await open(night("focused"));
    await more(/^Camera/, /^I changed the optics/);
    expect(on()).toBe("Focus again from the start?");
    expect(
      sheet().getByText(/nor do flats taken until now, today's included\. Take new ones after this\./),
    ).toBeTruthy();
    expect(told(at)).toEqual([]);
    await tap("Start over");
    expect(told(at)).toEqual(['POST /api/setup/reset {"what":"optics"}']);
    expect(on()).toBeNull();
    await waitFor(() => expect(document.querySelector(".steps [aria-current]")?.textContent).toMatch(/Focus/));
  });

  it("is focused after that even where tonight's focus had been skipped", async () => {
    const skipped = (n: Recorded) =>
      void Object.assign(
        (n.setup["steps"] as Body[]).find((s) => s["id"] === "imaging_focus")!,
        { state: "skipped" },
      );
    const at = await open(night("focused", skipped));
    await more(/^Camera/, /^I changed the optics/);
    await tap("Start over");
    await waitFor(() =>
      expect(told(at)).toEqual([
        'POST /api/setup/reset {"what":"optics"}',
        'POST /api/setup/steps/imaging_focus {"action":"unskip"}',
      ]),
    );
  });

  it("asks once more when it is busy with something the page didn't know of", async () => {
    const at = await open(night("focused"));
    at.refuse.push(["/api/setup/reset", 409, "the camera is busy: ask again with stop true to end it"]);
    await more(/^Camera/, /^I changed the optics/);
    await tap("Start over");
    expect(on()).toBe("The camera is busy");
    // Nobody has to read the console's own words.
    expect(screen.getByRole("dialog").textContent).not.toMatch(/stop true/);
    await tap("End it and start over");
    expect(told(at)).toEqual([
      'POST /api/setup/reset {"what":"optics"}',
      'POST /api/setup/reset {"what":"optics","stop":true}',
    ]);
  });

  it("says what a photograph costs before it ends one for that", async () => {
    const at = await open(night("runStacking"));
    await more(/^Camera/, /^I changed the optics/);
    await tap("Start over");
    expect(told(at)).toEqual([]);
    expect(on()).toBe("End the photograph of M42?");
    expect(sheet().getByText("Its 4 photos will be saved first.")).toBeTruthy();
    await tap("Start over");
    // It said so itself, and the console need not ask again.
    await waitFor(() => expect(told(at)).toContain('POST /api/setup/reset {"what":"optics","stop":true}'));
  });
});

describe("a phone the console doesn't know", () => {
  const answers = (status: number) => vi.stubGlobal("fetch", async () => new Response("{}", { status }));

  it("is told to pair again, and where the code is", async () => {
    await open(night("focused"));
    answers(401);
    await waitFor(() => expect(headline()).toBe("Pair this device again"));
    expect(screen.getByText(/It is in the file console-token on the telescope's computer\./)).toBeTruthy();
    expect(button("Open it again")).toBeTruthy();
    // It knows nothing of the telescope's parts then.
    await more();
    expect(document.querySelectorAll(".over .door")).toHaveLength(0);
  });

  it("waits a minute after too many wrong codes, and is back by itself", async () => {
    await open(night("focused"));
    const known = globalThis.fetch;
    answers(429);
    await waitFor(() => expect(headline()).toBe("Too many wrong codes"));
    expect(screen.getByText("Wait a minute.")).toBeTruthy();
    vi.stubGlobal("fetch", known);
    await waitFor(() => expect(headline()).not.toBe("Too many wrong codes"));
    await later(10);
  });
});
