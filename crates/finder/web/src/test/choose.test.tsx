// Choosing: what the list says on an eyepiece night, what the search finds, and the Moon, which the console doesn't know.
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { TargetMatch } from "../api";
import { positionOf } from "../position";
import { separation } from "../sky/astro";
import { moonFrom } from "../sky/moon";
import { button, fresh, headline, later, night, open, press, tap, type Body, type Recorded } from "./page";

fresh();

/** 8:35 PM on a December evening, with a full Moon halfway up in the east. */
const T = Date.UTC(2026, 11, 23, 1, 35) / 1000;
const SITE = { lat: 35, lon: -75 };
const moved = (n: Recorded) => {
  n.session.time = T;
  n.session["site"] = { lat_deg: SITE.lat, lon_deg: SITE.lon };
};
/** The same evening with an eyepiece in the telescope, which is ready to go. */
const byEye = (edit: (n: Recorded) => void = () => {}) =>
  night("swung", (n) => {
    moved(n);
    const steps = n.setup["steps"] as Body[];
    for (const s of steps) if (s["id"] === "line_up") s["state"] = "done";
    edit(n);
  });
const byCamera = () => night("focused", moved);

const match = (id: string, over: Partial<TargetMatch> = {}): TargetMatch =>
  ({
    id,
    messier: null,
    common_names: [],
    kind: "Galaxy",
    family: "galaxy",
    ra_deg: 1.8161,
    dec_deg: 27.708,
    constellation: "",
    major_arcmin: 2,
    minor_arcmin: 1,
    pa_deg: 40,
    mag: 13.2,
    class: "pointable",
    ...over,
  }) as TargetMatch;
const NGC_1 = match("NGC 1");
const SPOT = "05h33m00.0s -05d03m00s";
const PLACE = match(SPOT, { kind: "Sky position", family: "position", ra_deg: 83.25, dec_deg: -5.05, mag: null });

const type = (words: string) =>
  act(async () => void fireEvent.change(screen.getByRole("searchbox"), { target: { value: words } }));
const rows = () => [...document.querySelectorAll<HTMLElement>(".row")];
/** The lines of a row, as somebody reads them. */
const lines = (row: HTMLElement) => [...row.querySelectorAll("b, .when")].map((e) => e.textContent);
const main = () => document.querySelector("footer.act button")?.textContent;
const sent = (at: { told: string[] }) =>
  at.told.flatMap((t) =>
    t.startsWith("PUT /api/session") ? [(JSON.parse(t.slice(17)) as { target: string }).target] : [],
  );
/** How far what it was sent to is from where the Moon stands at that time, in degrees. */
const offMoon = (told: string, time: number) => {
  const [to, moon] = [positionOf(told)!, moonFrom(SITE, time)];
  return separation(to.ra, to.dec, moon.ra, moon.dec);
};

describe("the list on an eyepiece night", () => {
  it("says what each one is, and of the one that is picked why to look and for how long", async () => {
    await open(byEye());
    const orion = rows().find((r) => /^Orion Nebula/.test(r.textContent))!;
    expect(lines(orion)).toHaveLength(2);
    expect(lines(orion)[1]).toMatch(/^Nebula\. \d+° up, southeast$/);
    await press(orion);
    expect(lines(orion)[2]).toMatch(
      /^Wings of light around four close stars, the Trapezium\. Up until \d+:\d\d\sAM\.$/,
    );
    expect(rows().filter((r) => lines(r).length > 2)).toHaveLength(1);
    // There is no page of it to turn to: the telescope sets out from here.
    expect(main()).toBe("Go to M42");
  });

  it("begins with the Moon while that is up, and sends the telescope to where it stands", async () => {
    const at = await open(byEye());
    expect(lines(rows()[0]!)[0]).toBe("The Moon");
    expect(main()).toBe("Go to the Moon");
    await tap("Go to the Moon");
    await waitFor(() => expect(at.told.length).toBeGreaterThan(2));
    expect(sent(at)).toHaveLength(1);
    expect(offMoon(sent(at)[0]!, T)).toBeLessThan(0.01);
    expect(at.told.slice(1, 3).map((t) => t.split(" ")[1])).toEqual(["/api/goto", "/api/track"]);
  });

  it("goes on down it to what the telescope has not been on yet tonight", async () => {
    const best = async (been: object) => {
      localStorage.setItem("finder.been", JSON.stringify(been));
      cleanup();
      await open(byEye());
      const [here] = rows().filter((r) => r.getAttribute("aria-current"));
      return [lines(here!)[0], rows().indexOf(here!)];
    };
    expect(await best({})).toEqual(["The Moon", 0]);
    const names = rows().map((r) => lines(r)[0]!);
    // Of another night's nothing counts.
    expect(await best({ Moon: T - 86_400 })).toEqual(["The Moon", 0]);
    expect(await best({ Moon: T - 900 })).toEqual([names[1], 1]);
    // Not back up to one that it came past, wherever the last one stands in the list.
    const [{ bestTonight }, { getNight }] = await Promise.all([import("../stages/Choose"), import("../console")]);
    const [, second, , fourth] = bestTonight(getNight()).map((t) => t.id);
    expect(await best({ Moon: T - 900, [second!]: T - 600, [fourth!]: T - 300 })).toEqual([names[2], 2]);
  });

  it("knows what that was from having followed it", async () => {
    await open(night("there", moved));
    await waitFor(() => expect(JSON.parse(localStorage.getItem("finder.been")!)).toEqual({ M42: T }));
  });

  it("on a camera night has no Moon, which is too bright for long photos, but the search finds it", async () => {
    await open(byCamera());
    expect(rows().map((r) => lines(r)[0])).not.toContain("The Moon");
    expect(lines(rows()[0]!)[1]).toMatch(/ up, \w+\. Best \d+:\d\d\s[AP]M$/);
    await tap("Search");
    await type("moon");
    expect(lines(rows()[0]!)[0]).toBe("The Moon");
    // It has no page, for there is nothing to photograph.
    expect(main()).toBe("Go to the Moon");
  });

  it("has the target of a link picked, until somebody picks another one", async () => {
    history.replaceState(null, "", "/#choose/M81");
    await open(byEye());
    expect(main()).toBe("Go to M81");
    await press(rows().find((r) => /^Orion Nebula/.test(r.textContent))!);
    expect(main()).toBe("Go to M42");
  });
});

describe("a photograph as the night ends", () => {
  /** So many minutes after 6 AM. The Sun is 12° down at about 6:07, and comes up at about 7:05. */
  const at = (minutes: number) =>
    night("focused", (n) => {
      moved(n);
      n.session.time = Date.UTC(2026, 11, 23, 11, minutes) / 1000;
    });
  const page = async (minutes: number) => {
    history.replaceState(null, "", "/#choose/M81");
    cleanup();
    await open(at(minutes));
    const lengths = [...document.querySelectorAll(".lengths button")].map((b) => b.childNodes[0]!.textContent);
    return [document.querySelector("header.say p")?.textContent, main(), lengths];
  };

  it("is still to be had in the morning light, for as long as there is time before the Sun is up", async () => {
    const [, dark, all] = await page(-180);
    expect(dark).toBe("Photograph M81");
    expect(all).toContain("5 min");
    expect(all).toHaveLength(4);
    // Nobody is told that it is best tonight, or offered a whole night of it.
    const [, light, few] = await page(30);
    expect([light, few]).toEqual(["Photograph M81", ["5 min"]]);
  });

  it("is not begun any more in the last minutes, and the page says why", async () => {
    const [line, wide, none] = await page(58);
    expect([wide, none]).toEqual(["Another target", []]);
    expect(line).toBe("It's too light to photograph it now.");
  });
});

describe("the search", () => {
  const search = async (words: string, found: TargetMatch[] = [], first = byEye()) => {
    const at = await open(first, { answer: { "/api/targets": () => found } });
    await tap("Search");
    await type(words);
    return at;
  };
  const best = async (name: string) => {
    await waitFor(() => expect(lines(rows()[0]!)[0]).toBe(name));
    return lines(rows()[0]!);
  };

  it("finds the very number first, and never offers another one on the way there", async () => {
    // The page's own list has six that begin with it.
    await search("NGC 1", [NGC_1]);
    expect(main()).toBeUndefined();
    const [, what, more] = await best("NGC 1");
    expect(what).toMatch(/^Galaxy, mag 13\.2\. \d+° up, west$/);
    expect(more).toMatch(/^Up until /);
    expect(rows().length).toBeGreaterThan(3);
    expect(main()).toBe("Go to NGC 1");
  });

  it("offers what begins like it when the console doesn't answer", async () => {
    const at = await open(byEye());
    await tap("Search");
    at.down = true;
    await type("NGC 1");
    await waitFor(() => expect(main()).toMatch(/^Go to NGC 1\d+/));
  });

  it("says of what stands beside the Sun that this is why, and when it is up again", async () => {
    await search("mercury");
    expect(await best("Mercury")).toEqual(["Mercury", "Too close to the Sun", "Up again in May."]);
    expect(main()).toBeUndefined();
    await type("lagoon");
    expect(await best("Lagoon Nebula")).toEqual([
      "Lagoon Nebula",
      "Too close to the Sun",
      "Up again in February, before dawn.",
    ]);
  });

  it("says when what has set is up again", async () => {
    await search("ring", [], byCamera());
    const [, why, again] = await best("Ring Nebula");
    expect(why).toMatch(/^Too low/);
    expect(again).toMatch(/^Up again on Wednesday at \d+:\d\d\sPM\.$/);
  });

  it("knows what never gets high enough from here", async () => {
    await search("NGC 5139", [
      match("NGC 5139", { common_names: ["omega Centauri"], ra_deg: 201.697, dec_deg: -47.48 }),
    ]);
    expect(await best("Omega Centauri")).toEqual(["Omega Centauri", "Never 15° up from here"]);
    expect(main()).toBeUndefined();
  });

  it("writes a place in the sky the way people do, and goes to the very place", async () => {
    const at = await search("5h33m -5d3m", [PLACE]);
    const [, up, until] = await best("05h\u00a033m, −5°\u00a003′");
    expect(up).toMatch(/^\d+° up, southeast$/);
    expect(until).toMatch(/^Up until /);
    await tap("Go to 05h\u00a033m, −5°\u00a003′");
    await waitFor(() => expect(sent(at)).toEqual([SPOT]));
  });

  it("calls it the same where it says what comes after a photograph", async () => {
    await search("5h33m -5d3m", [PLACE], byCamera());
    await best("05h\u00a033m, −5°\u00a003′");
    await tap("Choose 05h\u00a033m, −5°\u00a003′");
    await tap(/^Until/);
    const then = button(/^(stays on|puts itself away)/);
    if (/^puts/.test(then.textContent)) await press(then);
    const line = document.querySelector("header.say p:not([aria-hidden])")!;
    expect(line.textContent).toBe("Then it stays on 05h\u00a033m, −5°\u00a003′.");
  });
});

describe("on the Moon", () => {
  const onTheMoon = (edit: (n: Recorded) => void = () => {}) =>
    night("there", (n) => {
      moved(n);
      const target = { ...PLACE, id: "05h04m00.0s +27d10m00s", ra_deg: 76, dec_deg: 27.167 };
      // Where the console was told to go an hour before.
      const { ra, dec } = moonFrom(SITE, T - 3600);
      Object.assign(target, { ra_deg: ra, dec_deg: dec, id: written(ra, dec) });
      n.session["target"] = target;
      n.session["track"] = { ...(n.session["track"] as Body), target };
      n.session["goto"] = { state: "done", target_id: target.id };
      n.session["guidance"] = null;
      // The eyepiece has been lined up.
      for (const s of n.setup["steps"] as Body[]) if (s["id"] === "line_up") s["state"] = "done";
      edit(n);
    });
  const said = () => document.querySelector("header.say p")!.textContent;

  it("goes by its name, says how far it has gone on, and is centred again where it is by now", async () => {
    const at = await open(onTheMoon());
    expect(headline()).toBe("The Moon");
    expect(said()).toMatch(/^It has moved on by 0\.\d° since\.$/);
    expect(document.body.textContent).not.toMatch(/\d\dh\d\dm/);
    // There is room for two small buttons, and this one is what it takes here.
    expect(screen.queryByRole("button", { name: "Stop following" })).toBeNull();
    // What it is told to go to next is its target from then on, though it still follows the last one.
    at.answer["PUT /api/session"] = () => {
      const target = { ...PLACE, id: sent(at)[0]! };
      return Object.assign(at.now.session, { target });
    };
    await tap("Centre it again");
    await waitFor(() => expect(at.told.length).toBeGreaterThan(2));
    expect(offMoon(sent(at)[0]!, T)).toBeLessThan(0.01);
    expect(at.told[1]).toMatch(/^POST \/api\/goto/);
  });

  it("is centred with the arrows while the eyepiece isn't lined up, and that can be done from there", async () => {
    const lined = (state: string) => (n: Recorded) => {
      for (const s of n.setup["steps"] as Body[]) if (s["id"] === "line_up") s["state"] = state;
    };
    const at = await open(onTheMoon(lined("not_done")));
    expect([headline(), said()]).toEqual(["The Moon", "Centre it in the eyepiece with the arrows."]);
    expect(screen.queryByRole("button", { name: "Centre it again" })).toBeNull();
    await tap("Line up the eyepiece");
    await waitFor(() => expect(headline()).toBe("Line up the eyepiece"));
    expect(at.told).toEqual([]);
  });

  it("sends it to the Moon again, and not to what was chosen since", async () => {
    const at = await open(
      onTheMoon((n) => (n.session["target"] = { ...(n.session["target"] as Body), id: "M31", messier: "M31" })),
    );
    expect(headline()).toBe("The Moon");
    await tap("Centre it again");
    await waitFor(() => expect(at.told.length).toBeGreaterThan(2));
    expect(sent(at)).toHaveLength(1);
    expect(offMoon(sent(at)[0]!, T)).toBeLessThan(0.01);
  });

  it("is not pushed aside again by a step of the arrows that was still to come", async () => {
    const at = await open(onTheMoon());
    for (let i = 0; i < 20; i += 1) at.refuse.push(["/api/mount/nudge", 409, "the mount is already moving"]);
    const steps = () => at.told.filter((t) => t.includes("nudge")).length;
    await tap("Move up");
    await later(500);
    expect(steps()).toBeGreaterThan(1);
    await tap("Centre it again");
    const so = steps();
    await later(900);
    expect(steps()).toBe(so);
    expect(at.told.at(-1)).toMatch(/^POST \/api\/track/);
  });

  it("is where the telescope should be, although the finder sees no star beside so much light", async () => {
    await open(
      onTheMoon((n) => {
        n.session["goto"] = {
          ...(n.session["goto"] as Body),
          state: "failed",
          reason: "no frame solved after settling",
        };
        n.session["track"] = { wanted: false, state: "off", ended_reason: "goto_failed" };
        n.session["pointing"] = null;
      }),
    );
    expect(headline()).toBe("The Moon");
    expect(screen.getByText("It should be there. The Moon is too bright for the finder to check.")).toBeTruthy();
    expect(button("Centre it again")).toBeTruthy();
    expect(main()).toBe("Next target");
  });

  it("may be beside the eyepiece then, where that isn't lined up", async () => {
    await open(
      onTheMoon((n) => {
        const failed = { state: "failed", reason: "no frame solved after settling" };
        n.session["goto"] = { ...(n.session["goto"] as Body), ...failed };
        n.session["track"] = { wanted: false, state: "off", ended_reason: "goto_failed" };
        n.session["pointing"] = null;
        for (const s of n.setup["steps"] as Body[]) if (s["id"] === "line_up") s["state"] = "not_done";
      }),
    );
    expect(said()).toBe("It should be about there. The Moon is too bright for the finder to check.");
  });
});

/** The console's way of writing a place, without the page's own help. */
function written(ra: number, dec: number): string {
  const two = (v: number) => String(v).padStart(2, "0");
  const [s, a] = [Math.floor((ra / 15) * 3600), Math.floor(Math.abs(dec) * 3600)];
  return (
    `${two(Math.floor(s / 3600))}h${two(Math.floor(s / 60) % 60)}m${two(s % 60)}.0s ` +
    `${dec < 0 ? "-" : "+"}${two(Math.floor(a / 3600))}d${two(Math.floor(a / 60) % 60)}m${two(a % 60)}s`
  );
}
