// What each moment of a night says, what its one button does, and what happens when the answer is no.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, onTestFinished, vi } from "vitest";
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
  staying,
  stop,
  stoppedOnTheWay,
  tap,
  type Body,
  type Name,
} from "./test/page";

fresh();

describe("the page follows the night", () => {
  // One button at the foot of the screen, and it is Stop whenever the telescope is moving.
  it.each<[Name, string | RegExp, string | null]>([
    ["noKind", "What's in the focuser?", null],
    ["noSite", "Where are you observing from?", "Save this place"],
    ["star", "Turn the focuser slowly", "Done"],
    ["found", "In focus", "Done"],
    ["going", /^Moving to /, "Stop the telescope"],
    ["there", "Orion Nebula M42", "Next target"],
    ["runSlewing", "Moving to M42", "Stop the telescope"],
    ["runFocusPause", "Focus not measured yet", "Photograph M42"],
    ["runCentring", "Centring M42", "Stop the telescope"],
    ["runStacking", / left$/, "End and save"],
    ["runEnded", /M42|photos/, "Next target"],
  ])("%s", async (name, title, main) => {
    await open(night(name));
    await waitFor(() => expect(headline()).toMatch(title));
    const foot = document.querySelector<HTMLElement>("footer.act");
    if (main == null) return expect(foot).toBeNull();
    expect(within(foot!).getAllByRole("button")).toEqual([button(main)]);
    expect(stop() != null).toBe(main === "Stop the telescope");
  });

  it("opens a new night on its first screen, and an unfinished one where it has got to", async () => {
    await open(night("focused"), { begun: false });
    await waitFor(() => expect(headline()).toBe("Everything's up"));
  });

  it("goes straight to a photograph someone else began, and stays with it when it ends", async () => {
    const at = await open(night("runStacking"), { begun: false });
    await waitFor(() => expect(headline()).toMatch(/ left$/));
    const over = night("runEnded");
    at.now = { ...over, session: { ...over.session, time: at.now.session.time + 60 } };
    await waitFor(() => expect(button("Next target")).toBeTruthy(), { timeout: 4000 });
    expect(headline()).not.toBe("Everything's up");
  });
});

describe("one screen after another", () => {
  it("fades the old picture out, the same one that was there, and then takes it away", async () => {
    await open(night("focused"));
    await waitFor(() => expect(button("Choose")).toBeTruthy());
    await tap("Start");
    await waitFor(() => expect(document.querySelectorAll(".layer")).toHaveLength(1));
    const old = document.querySelector<HTMLElement>(".layer")!;
    await tap("Choose");
    expect(document.querySelectorAll(".layer")).toHaveLength(2);
    expect(old.isConnected).toBe(true);
    expect(old.dataset["gone"]).toBe("");
    await waitFor(() => expect(document.querySelectorAll(".layer")).toHaveLength(1));
  });
});

describe("the one button", () => {
  it("asks what is in the focuser once", async () => {
    const at = await open(night("noKind"));
    await tap(/^A camera/);
    expect(at.told).toEqual(['PUT /api/setup/kind {"kind":"imaging"}']);
  });

  it("takes a place the way people write one, and says what is wrong with one it cannot read", async () => {
    const at = await open(night("noSite"));
    const [lat, lon] = screen.getAllByRole("textbox");
    fireEvent.change(lat!, { target: { value: "40.7" } });
    fireEvent.change(lon!, { target: { value: "west" } });
    await tap("Save this place");
    expect(screen.getByText(/Give both as degrees/)).toBeTruthy();
    expect(at.told).toEqual([]);
    fireEvent.change(lon!, { target: { value: "74 W" } });
    await tap("Save this place");
    expect(at.told).toEqual(['PUT /api/session {"site":{"lat_deg":40.7,"lon_deg":-74}}']);
  });

  it("asks which side of the world a bare number is on", async () => {
    // This device is somewhere in America.
    const zone = vi.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(300);
    onTestFinished(() => zone.mockRestore());
    const at = await open(night("noSite"));
    const [lat, lon] = screen.getAllByRole("textbox");
    fireEvent.change(lat!, { target: { value: "40.7" } });
    fireEvent.change(lon!, { target: { value: "74" } });
    await tap("Save this place");
    expect(at.told).toEqual([]);
    const asked = within(screen.getByRole("dialog", { name: "74° east or west?" }));
    // The likelier one comes first, by this device's own clock.
    expect(asked.getAllByRole("button").map((b) => b.textContent)).toEqual(["West", "East", "Cancel"]);
    await press(asked.getByRole("button", { name: "West" }));
    expect(at.told).toEqual(['PUT /api/session {"site":{"lat_deg":40.7,"lon_deg":-74}}']);
  });

  it("goes from the first half of a place to the second on the keyboard's own Enter", async () => {
    const at = await open(night("noSite"));
    const [lat, lon] = screen.getAllByRole("textbox");
    lat!.focus();
    fireEvent.change(lat!, { target: { value: "40.7" } });
    fireEvent.submit(lat!.closest("form")!);
    expect(document.activeElement).toBe(lon);
    expect(at.told).toEqual([]);
    fireEvent.change(lon!, { target: { value: "-74" } });
    await act(async () => void fireEvent.submit(lon!.closest("form")!));
    expect(at.told).toEqual(['PUT /api/session {"site":{"lat_deg":40.7,"lon_deg":-74}}']);
  });

  it("goes to a target and holds it there, waiting out a mount that is still rolling to a stop", async () => {
    const at = await open(stoppedOnTheWay());
    await waitFor(() => expect(headline()).toBe("Stopped"));
    at.refuse.push(["/api/goto", 409, "the mount is already moving"]);
    await tap("Carry on to M42");
    await waitFor(() => expect(at.told.at(-1)).toMatch(/^POST \/api\/track/), { timeout: 3000 });
    expect(at.told.filter((t) => t.startsWith("POST /api/goto"))).toHaveLength(2);
    expect(screen.queryByText(/already moving/)).toBeNull();
  });

  it("says in the console's own words why something was refused", async () => {
    const at = await open(stoppedOnTheWay());
    await waitFor(() => expect(headline()).toBe("Stopped"));
    at.refuse.push(["/api/goto", 409, "the target is below the horizon limit"]);
    await tap("Carry on to M42");
    expect(await screen.findByText("The target is below the horizon limit.")).toBeTruthy();
  });

  it("lets go of a refusal when the screen is about something else, or after a while", async () => {
    const at = await open(stoppedOnTheWay());
    await waitFor(() => expect(headline()).toBe("Stopped"));
    at.refuse.push(["/api/goto", 409, "M42 is below the minimum altitude"]);
    await tap("Carry on to M42");
    expect(screen.getByRole("alert")).toBeTruthy();
    await later(1600);
    expect(screen.getByRole("alert")).toBeTruthy();
    await tap("Choose");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says a night plan has the telescope when one was begun elsewhere", async () => {
    const at = await open(night("focused"));
    await tap(/^Choose /);
    at.refuse.push(["/api/session", 409, "an imaging plan is running: stop it first"]);
    await tap(/^Photograph /);
    expect(screen.getByRole("alert").textContent).toBe("It is photographing already. End that first.");
  });

  it("asks for as long as the page said it would last", async () => {
    const at = await open(night("focused"));
    await tap(/^Choose /);
    const longest = [...document.querySelectorAll<HTMLElement>(".lengths button")].at(-1)!;
    expect(longest.textContent).toMatch(/^(All night|Until it's low)/);
    await press(longest);
    await staying();
    await tap(/^Photograph /);
    const { duration_s } = JSON.parse(at.told.at(-1)!.replace(/^\S+ \S+ /, "")) as { duration_s: number };
    expect(duration_s).toBeGreaterThan(300);
    expect(duration_s).toBeLessThan(43_200);
    expect(Number.isInteger(duration_s)).toBe(true);
  });

  it("asks before it ends a photograph, and saves it", async () => {
    const at = await open(night("runStacking"));
    await tap("End and save");
    expect(at.told).toEqual([]);
    const asked = within(screen.getByRole("dialog"));
    await press(asked.getByRole("button", { name: "End and save" }));
    expect(at.told).toEqual(["DELETE /api/imaging/run"]);
  });
});

describe("a pause for focus", () => {
  /** The run has asked for focus, and somebody has told it to carry on. */
  const again = (ends: number) =>
    night("runFocusPause", (n) => {
      const run = n.imaging["run"] as Body;
      run["focus"] = { verdict: "clearly_out" };
      run["pause_ends_at"] = ends;
    });

  it("is shown again when the run pauses a second time", async () => {
    const first = again(5000);
    const at = await open(first);
    await tap(/^Photograph anyway|^Photograph M42/);
    expect(headline()).toBe("Carrying on");
    // Still the pause that was answered: the run has not said what it does next.
    await later(1200);
    expect(headline()).toBe("Carrying on");
    at.now = again(9000);
    await waitFor(() => expect(headline()).not.toBe("Carrying on"), { timeout: 3000 });
  });
});

describe("what someone picked is not what the telescope holds", () => {
  it("when it was turned down: the screen names the one it follows", async () => {
    await open(
      night("there", (n) => {
        n.session["target"] = { ...(n.session["target"] as Body), id: "NGC 2632", messier: "M44" };
      }),
    );
    expect(headline()).toBe("Orion Nebula M42");
    expect(document.querySelector(".marks")!.textContent).not.toMatch(/M44/);
  });
});

describe("the second night", () => {
  it("leads to the focus, and takes last time's in one tap", async () => {
    await open(night("nextNight"), { begun: false });
    expect(button("Focus the camera")).toBeTruthy();
    await tap("Use last time's focus");
    expect(headline()).not.toMatch(/focus/i);
    expect(screen.queryByRole("button", { name: "Focus the camera" })).toBeNull();
    expect(Number(localStorage.getItem("finder.focus"))).toBeGreaterThan(0);
  });
});

describe("the list", () => {
  it("is one stop for the Tab key, with the arrow keys going from row to row", async () => {
    await open(night("focused"));
    const rows = () => [...document.querySelectorAll<HTMLElement>(".row")];
    expect(rows().filter((r) => r.tabIndex === 0)).toHaveLength(1);
    const [first, second] = rows();
    first!.focus();
    await act(async () => void fireEvent.keyDown(first!, { key: "ArrowDown" }));
    expect(document.activeElement).toBe(second);
    expect(second!.getAttribute("aria-current")).toBe("true");
    expect(rows().filter((r) => r.tabIndex === 0)).toEqual([second]);
  });
});

describe("looking elsewhere meanwhile", () => {
  it("keeps the photograph in sight and one tap away", async () => {
    await open(night("runStacking"));
    await tap("Choose");
    const back = await screen.findByRole("button", { name: /^M42: .* left$/ });
    await press(back);
    expect(headline()).toMatch(/ left$/);
  });
});

describe("the arrows", () => {
  it("make no step that was still waiting when they left the screen", async () => {
    const at = await open(night("there"));
    for (let i = 0; i < 9; i += 1) at.refuse.push(["/api/mount/nudge", 409, "Track is not tracking yet"]);
    await tap("Move up");
    await tap("Next target");
    const asked = at.told.length;
    await later(900);
    expect(at.told).toHaveLength(asked);
  });

  it("wait for the mount to take up its slack, and show which one was pressed", async () => {
    const at = await open(night("there"));
    at.refuse.push(["/api/mount/nudge", 409, "Track is not tracking yet"]);
    await tap("Move up");
    expect(button("Move up").dataset["on"]).toBe("true");
    await waitFor(() => expect(at.told).toHaveLength(2), { timeout: 2000 });
    expect(at.told[1]).toBe('POST /api/mount/nudge {"direction":"up","step":"fine","view":"mount"}');
    await waitFor(() => expect(button("Move up").dataset["on"]).toBeUndefined());
    expect(screen.queryByText(/not tracking/)).toBeNull();
  });

  it("make a step for every tap, in turn, and give up those still to come when someone turns back", async () => {
    const at = await open(night("there"));
    const ways = () => at.told.map((t) => /"direction":"(\w+)"/.exec(t)?.[1]);
    for (let i = 0; i < 4; i += 1) await poke(button("Move up"));
    await waitFor(() => expect(ways()).toEqual(["up", "up", "up", "up"]));
    at.told.length = 0;
    at.refuse.push(["/api/mount/nudge", 409, "the mount is already moving"]);
    for (let i = 0; i < 3; i += 1) await poke(button("Move up"));
    for (let i = 0; i < 2; i += 1) await poke(button("Move left"));
    // Each of them is lit until its own steps are made.
    expect(button("Move left").dataset["on"]).toBe("true");
    expect(button("Move up").dataset["on"]).toBe("true");
    await waitFor(() => expect(button("Move left").dataset["on"]).toBeUndefined(), { timeout: 2000 });
    // The first was on its way, turned down once, and made.
    expect(ways()).toEqual(["up", "up", "up", "up", "left", "left"]);
    at.told.length = 0;
    at.refuse.push(["/api/mount/nudge", 409, "the mount is already moving"]);
    for (let i = 0; i < 3; i += 1) await poke(button("Move up"));
    await poke(button("Move left"));
    await poke(button("Move down"));
    await waitFor(() => expect(button("Move down").dataset["on"]).toBeUndefined(), { timeout: 2000 });
    expect(ways()).toEqual(["up", "up", "left", "down"]);
  });

  it("make five steps in a row at most, and none once Stop is pressed", async () => {
    const at = await open(night("there"));
    // The mount takes the first one only after a while, so that all twelve are there before it is made.
    for (let i = 0; i < 4; i += 1) at.refuse.push(["/api/mount/nudge", 409, "the mount is already moving"]);
    for (let i = 0; i < 12; i += 1) await poke(button("Move up"));
    await waitFor(() => expect(button("Move up").dataset["on"]).toBeUndefined(), { timeout: 4000 });
    expect(at.told).toHaveLength(4 + 5);
    at.told.length = 0;
    for (let i = 0; i < 9; i += 1) at.refuse.push(["/api/mount/nudge", 409, "the mount is already moving"]);
    for (let i = 0; i < 3; i += 1) await poke(button("Move up"));
    await more(/^Stop the telescope/);
    const asked = at.told.length;
    await later(900);
    expect(at.told).toHaveLength(asked);
  });

  it("say what they are waiting for", async () => {
    const at = await open(night("there"));
    for (let i = 0; i < 6; i += 1) at.refuse.push(["/api/mount/nudge", 409, "Track is not tracking yet"]);
    await tap("Move up");
    await later(1500);
    expect(screen.queryByText("Waiting for the mount to settle.")).toBeNull();
    await waitFor(() => expect(screen.getByText("Waiting for the mount to settle.")).toBeTruthy(), { timeout: 900 });
    await waitFor(() => expect(screen.queryByText("Waiting for the mount to settle.")).toBeNull(), { timeout: 2000 });
  });

  it("let go of the target when asked", async () => {
    const lined = night("there", (n) => {
      (n.setup.steps as Body[]).find((s) => s.id === "line_up")!.state = "done";
    });
    const at = await open(lined);
    await tap("Stop following");
    expect(at.told).toEqual(['POST /api/track {"on":false}']);
  });

  it("have the spot held first while nothing is being followed: no step from there would come back to it", async () => {
    const at = await open(
      night("there", (n) => (n.session.track = { ...(n.session.track as Body), wanted: false, state: "off" })),
    );
    await tap("Move up");
    const step = 'POST /api/mount/nudge {"direction":"up","step":"fine","view":"mount"}';
    await waitFor(() => expect(at.told).toEqual(['POST /api/track {"on":true,"here":true}', step]));
    // Then it does not come back to it. But a step is better than none.
    at.told.length = 0;
    at.refuse.push(["/api/track", 409, "the finder camera has no live solve yet"]);
    await tap("Move up");
    await waitFor(() => expect(at.told).toHaveLength(2));
    expect(at.told[1]).toBe(step);
    expect(screen.queryByText(/live solve/)).toBeNull();
  });
});

describe("what lies over the page", () => {
  /** The phone's own back button, which answers a moment later. */
  const back = () =>
    act(async () => {
      const there = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
      history.back();
      await there;
    });
  const settled = () => later(30);

  it("goes away with the phone's back button, and nothing else does", async () => {
    await open(night("focused"));
    await tap("Choose M42");
    await tap(/^Each photo/);
    expect(screen.getByRole("dialog", { name: "Each photo" })).toBeTruthy();
    await back();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button("Photograph M42")).toBeTruthy();
    await back();
    expect(button("Choose M42")).toBeTruthy();
  });

  it("leaves no step behind when it is closed by its own button", async () => {
    await open(night("focused"));
    await tap("Choose M42");
    await tap(/^Each photo/);
    await tap("Done");
    await settled();
    await back();
    expect(button("Choose M42")).toBeTruthy();
  });

  it("is shut by Escape even after a button in it has gone grey", async () => {
    await open(night("focused"));
    await tap("Choose M42");
    await tap(/^Each photo/);
    (document.activeElement as HTMLElement).blur();
    await act(async () => void fireEvent.keyDown(document.body, { key: "Escape" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("puts a mistyped place right", async () => {
    const at = await open(
      night("focused", (n) => {
        n.session["site"] = { lat_deg: 40.1234, lon_deg: 75.5 };
      }),
    );
    await more(/^Mount/, /^Place 40\.1 N, 75\.5 E$/);
    const sheet = within(screen.getByRole("dialog", { name: "Place" }));
    const [lat, lon] = sheet.getAllByRole<HTMLInputElement>("textbox");
    expect([lat!.value, lon!.value]).toEqual(["40.1234 N", "75.5 E"]);
    fireEvent.change(lon!, { target: { value: "75.5 W" } });
    at.refuse.push(["/api/session", 400, "the disk is full"]);
    await press(sheet.getByRole("button", { name: "Save this place" }));
    expect(sheet.getByRole("alert").textContent).toBe("The disk is full.");
    await press(sheet.getByRole("button", { name: "Save this place" }));
    expect(at.told.at(-1)).toBe('PUT /api/session {"site":{"lat_deg":40.1234,"lon_deg":-75.5}}');
    expect(screen.getByRole("dialog", { name: "Mount" })).toBeTruthy();
  });

  it("leads on to another step, and back from there to where it was opened", async () => {
    await open(night("there", (n) => ((n.setup.steps as Body[]).find((s) => s.id === "line_up")!.state = "skipped")));
    const was = headline();
    await more(/^Finder camera/, /^Line up the eyepiece/);
    await settled();
    expect(headline()).not.toBe(was);
    await back();
    expect(headline()).toBe(was);
  });

  it("has the keyboard to itself, and gives it back", async () => {
    await open(night("runStacking"));
    const closer = button("Look closer");
    closer.focus();
    await tap("Look closer");
    const photo = screen.getByRole("dialog", { name: "The photo up close" });
    expect(document.querySelector(".app")!.hasAttribute("inert")).toBe(true);
    expect(photo.contains(document.activeElement)).toBe(true);
    await act(async () => void fireEvent.keyDown(document.activeElement!, { key: "Escape" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector(".app")!.hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(closer);
  });
});
