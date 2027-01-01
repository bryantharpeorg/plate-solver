import { describe, expect, it } from "vitest";
import type { GoToProgress, ImagingRun, PlanView } from "./api";
import { lookView } from "./eyepiece";
import {
  after,
  alignView,
  engaged,
  lastPhoto,
  cutNews,
  cutOff,
  drawn,
  finderFocusView,
  focused,
  focusView,
  inTheChat,
  justEnded,
  lead,
  linedUp,
  moveView,
  progress,
  road,
  shootView,
  slips,
  stageNow,
  starOf,
  startView,
  stirring,
  swing,
  toGo,
  type Facts,
  type Slips,
  type Stage,
  type View,
  planOver,
  runName,
  saidWho,
} from "./guide";
import { tonightsRows } from "./got";
import nights from "./test/nights.json";
import { clock } from "./words";

// Answers recorded from the simulated console through one visual and two camera nights.
type Name = keyof typeof nights;
function facts(name: Name, change: (f: Facts) => void = () => {}): Facts {
  const night = structuredClone(nights[name]) as unknown as Omit<Facts, "online" | "now">;
  const f: Facts = { ...night, online: true, now: night.session?.time ?? 0 };
  change(f);
  return f;
}
const say = (v: View) => [v.title, v.main?.label ?? null];
/** Nothing on the telescope answers: its own program, on the computer that this page comes from, finds no finder camera. */
const mute = (f: Facts) => {
  const row = f.status!.groups.flatMap((g) => g.rows).find((r) => r.key === "scope_node")!;
  Object.assign(row, { state: "down", words: "Not connected" });
  Object.assign(f.session!.node!, { connected: false, address: "127.0.0.1:50051" });
  f.session!.mount!.connected = false;
};

describe("where the night is", () => {
  it.each<[Name, string]>([
    ["noKind", "start"],
    ["noSite", "start"],
    ["siteSet", "focus"],
    ["rough", "focus"],
    ["star", "focus"],
    ["swing", "move"],
    ["going", "move"],
    ["solving", "move"],
    ["runSlewing", "shoot"],
    ["runFocusPause", "focus"],
    ["runStacking", "shoot"],
  ])("%s opens on %s", (name, stage) => expect(stageNow(facts(name))).toBe(stage));

  it("goes back to the start whenever the console stops answering", () => {
    expect(stageNow(facts("star", (f) => (f.online = false)))).toBe("start");
  });

  it("asks a camera for no line-up, and an eyepiece only for one never kept", () => {
    expect(linedUp(facts("focused"))).toBe(true);
    expect(linedUp(facts("swung"))).toBe(false);
    expect(stageNow(facts("swung"))).toBe("align");
    const kept = facts("swung", (f) => {
      const s = f.setup!.steps.find((x) => x.id === "line_up")!;
      s.state = "done";
      s.kept = { what: "aim_point", from: f.now - 3 * 86400 };
    });
    expect(stageNow(kept)).toBe("choose");
    // Nobody is shown a step they do not need. Going there on purpose says where the line-up came from.
    expect(road(kept, "choose").map((s) => s.label)).toEqual(["Start", "Choose", "Look"]);
    expect(alignView(kept).line).toMatch(/^Kept from \w+day\./);
    expect(road(facts("swung"), "align").map((s) => s.label)).toEqual(["Start", "Align", "Choose", "Look"]);
    // A mount that has gone quiet takes nothing off the list: the button still says to line up.
    const away = facts("swung", (f) => Object.assign(f.setup!.steps[0]!, { state: "not_done", missing: ["mount"] }));
    expect(after(away).label).toBe("Line up the eyepiece");
    expect(road(away, "start").map((s) => s.label)).toEqual(["Start", "Align", "Choose", "Look"]);
  });

  it("has nothing to choose from before anybody has said where this is", () => {
    const choose = (f: Facts) => road(f, "start").find((s) => s.id === "choose");
    expect(choose(facts("noSite"))).toMatchObject({ idle: true });
    expect(choose(facts("siteSet"))).not.toHaveProperty("idle");
  });

  it("shows what is going on before what was left undone, when the night was begun from a chat", () => {
    // Nobody lined up the eyepiece or focused with the page, and the telescope is on M42 all the same.
    expect(stageNow(facts("there"))).toBe("look");
    expect(lookView(facts("there")).more.map((a) => a.label)).toEqual(["Line up the eyepiece"]);
    expect(stageNow(facts("runEnded"))).toBe("shoot");
    expect(stageNow(facts("runEnded", (f) => (f.now += 14 * 3600)))).toBe("focus");
    expect(stageNow(facts("failed", (f) => (f.imaging!.run = undefined)))).toBe("move");
  });

  it("stays on the target while it is being followed", () => {
    const f = facts("there", (x) => (x.setup!.steps.find((s) => s.id === "line_up")!.state = "skipped"));
    expect(stageNow(f)).toBe("look");
  });
});

describe("what the camera sees", () => {
  type Change = (f: Facts) => void;
  /** M42 is followed, on a night whose photograph ended five minutes ago. */
  const ended = (change: Change = () => {}) =>
    facts("runEnded", (f) => {
      f.setup!.steps.find((s) => s.id === "imaging_focus")!.state = "skipped";
      f.imaging!.run!.ended!.at = f.now - 300;
      f.session!.motion!.since = f.now - 4000;
      change(f);
    });
  /** The same, and nothing has been photographed. */
  const there = (change: Change = () => {}) =>
    ended((f) => {
      Object.assign(f.imaging!, { run: undefined, stack: undefined });
      change(f);
    });
  const last = (f: Facts, at: Stage = "choose") => road(f, at).find((s) => s.id === "finish")!;

  it("is on show by itself once the telescope stands on a target, and what was left undone comes first", () => {
    expect(stageNow(there())).toBe("aim");
    const undone = there((f) => (f.setup!.steps.find((s) => s.id === "imaging_focus")!.state = "not_done"));
    expect(stageNow(undone)).toBe("focus");
    // Whoever wants to see it all the same has one tap to it.
    expect(last(undone, "focus")).toMatchObject({ to: "aim" });
    expect(last(undone, "focus")).not.toHaveProperty("idle");
  });

  it("is the last step wherever the telescope points, as soon as that is known", () => {
    expect(last(facts("focused"))).toMatchObject({ to: "aim" });
    expect(last(facts("focused"))).not.toHaveProperty("idle");
    expect(last(facts("siteSet"))).toMatchObject({ idle: true });
    // At an eyepiece there is as much to say of what is in there.
    expect(last(facts("swung"))).toMatchObject({ to: "look" });
    expect(last(facts("swung"))).not.toHaveProperty("idle");
    const unseen = facts("swung", (f) => void (f.setup!.steps.find((s) => s.id === "first_solve")!.state = "not_done"));
    expect(last(unseen)).toMatchObject({ idle: true });
  });

  it("leaves that step to a photograph or a move for as long as it goes on", () => {
    const moving = there((f) => (f.session!.goto!.state = "slewing"));
    for (const f of [facts("runStacking"), facts("runSlewing"), moving]) expect(last(f)).toMatchObject({ to: null });
  });

  it("comes back after a photograph once somebody has sent the telescope to a target since", () => {
    expect(stageNow(ended())).toBe("shoot");
    const sent = (change: Change = () => {}) =>
      ended((f) => {
        f.session!.motion!.since = f.now - 60;
        change(f);
      });
    expect(stageNow(sent())).toBe("aim");
    // Not while it is still on its way, nor where it was only told to go on following as the photograph ended, nor for a
    // bare spot that it holds for a steady star to focus on.
    expect(justEnded(sent((f) => (f.session!.track!.state = "armed")))).toBe(true);
    const kept = sent((f) => (f.session!.motion!.since = f.imaging!.run!.ended!.at + 2));
    expect(stageNow(kept)).toBe("shoot");
    expect(stageNow(sent((f) => (f.session!.track!.target!.id = "here")))).toBe("shoot");
    // A photograph that a power cut has ended is the news until then too.
    const cut = (since?: number) =>
      there((f) => {
        const at = new Date((f.now - 3600) * 1000).toISOString().slice(0, 19).replaceAll(":", "-");
        f.imaging!.unfinished_run = `runs/${at}Z-M42`;
        f.session!.motion = since != null ? { by: "page", tool: "goto", since: f.now - since } : undefined;
      });
    expect([stageNow(cut()), stageNow(cut(60))]).toEqual(["shoot", "aim"]);
    // Whoever has chosen something else has read about it.
    const other = cut();
    other.session!.target = { ...other.session!.target!, id: "NGC 1432", messier: "M45" };
    expect([cutNews(cut()), cutNews(other), stageNow(other)]).toEqual(["M42", null, "aim"]);
    // It is later news than a list that had come to its end before.
    const after = (ago: number) => {
      const f = cut();
      f.imaging!.run = undefined;
      f.session!.target = null;
      f.session!.track = { wanted: false, state: "off" };
      f.plan = {
        state: "ended",
        items: [],
        alerts: [],
        ended: { reason: "done", at: f.now - ago, rested: true },
      } as never;
      return shootView(f).title;
    };
    expect([after(7200), after(1800)]).toEqual(["M42 was cut short", "The night is done"]);
  });
});

describe("start", () => {
  it("asks one question at a time", () => {
    expect(startView(facts("noKind"), true).title).toBe("What's in the focuser?");
    expect(startView(facts("noSite"), true).title).toBe("Where are you observing from?");
  });

  it("sends a camera straight to focus once everything is up", () => {
    const v = startView(facts("siteSet"), true);
    expect(say(v)).toEqual(["Everything's up", "Focus the camera"]);
    // The list of parts already says so.
    expect(v.quiet).toBe(true);
  });

  it("keeps its place when a cloud goes over", () => {
    const cloud = (f: Facts) => {
      Object.assign(f.setup!.steps[0]!, { state: "not_done", missing: ["star_database"] });
      f.status!.groups.flatMap((g) => g.rows).find((r) => r.key === "star_database")!.state = "look";
      f.session!.field = { ...f.session!.field!, unsolved_s: 90 };
    };
    expect(stageNow(facts("focused", cloud))).toBe("choose");
    expect(stageNow(facts("there", cloud))).toBe("look");
  });

  it("says when nothing can be reached", () => {
    expect(startView(facts("siteSet"), false).title).toBe("Can't reach the telescope");
  });
});

describe("focus", () => {
  it("talks through the turn of the focuser", () => {
    expect(focusView(facts("siteSet")).title).toBe("Focus the camera");
    expect(focusView(facts("rough")).title).toBe("Finding a star");
    const ring = facts("rough", (f) => {
      const { since } = Object.assign(f.imaging!.focus!.aid!, { rough_frame: 3 });
      f.search = { since, frame: 3, blank: 0, saw: "ring", longer: false, covered: false };
    });
    expect(focusView(ring).title).toBe("Make the ring smaller");
    expect(focusView(facts("found")).title).toBe("In focus");
    expect(focusView(facts("found")).line).toMatch(/^As sharp as it gets, .* px\. Lock the focuser\.$/);
    expect(focusView(facts("focused")).title).toBe("In focus");
  });

  it("says so when the stars have been smaller earlier tonight, but not for what the air does", () => {
    const line = (value: number) => {
      const f = facts("found", (f) => (f.imaging!.focus!.record = { tonight: { value, at: f.now - 3600 } }));
      return focusView(f).line;
    };
    expect(line(3.1)).toBe("3.7 px, but 3.1 px earlier tonight. Once more?");
    expect(line(3.4)).toBe("As sharp as it gets, 3.7 px. Lock the focuser.");
  });

  it("keeps the buttons where they are, whatever one reading brings", () => {
    const one = (change: object) =>
      focusView(facts("star", (f) => void Object.assign(f.imaging!.focus!.aid!.star!, { px: 9, held: 9, ...change })));
    for (const v of [one({}), one({ lost: 2 }), one({ held: 1 }), one({ px: null }), one({ saturated: true })])
      expect([v.main?.label, ...v.more.map((m) => m.label)]).toEqual(["Done", "Another star"]);
    // One photo without the star is no reason to say it is lost.
    expect([one({ lost: 1 }).title, one({ lost: 2 }).title]).toEqual([one({}).title, "Star lost"]);
  });

  it("says so when it is two stars that the console measures as one, until another is picked", () => {
    const { aid } = facts("star").imaging!.focus!;
    const f = facts("star", (f) => (f.two = starOf({ since: aid!.since, star: aid!.star! })));
    expect(focusView(f)).toMatchObject({ title: "More than one star", main: { label: "Done" } });
    expect(focusView(f).more.map((m) => m.label)).toEqual(["Another star"]);
    f.imaging!.focus!.aid!.star!.picks += 1;
    expect(focusView(f).title).toBe(focusView(facts("star")).title);
  });

  it("leads on with a star that has grown too bright, and says so", () => {
    const bright = (name: "star" | "found") =>
      focusView(facts(name, (f) => void (f.imaging!.focus!.aid!.star!.saturated = true)));
    const [turning, there] = [bright("star"), bright("found")];
    expect(turning).toMatchObject({
      title: focusView(facts("star")).title,
      line: "Too bright to measure well. Pick another star.",
    });
    expect(there).toMatchObject({ title: "In focus", line: focusView(facts("found")).line, tone: "good" });
  });

  it("guides the finder camera's own focuser", () => {
    const f = facts("siteSet");
    expect(finderFocusView(f, null).main!.deed).toBe("finder.start");
    const aid = { state: "running", median: { value: 3.4 }, best: 3.1, trend: "worse", found: false };
    expect(finderFocusView(f, aid)).toMatchObject({
      title: "Turn the other way",
      line: "It's getting bigger. Best so far 3.1 px.",
    });
    expect(finderFocusView(f, { ...aid, found: true }).tone).toBe("good");
  });
});

describe("align", () => {
  it("waits for the sky by itself, then explains why it cannot see it", () => {
    const waiting = facts("siteSet", (f) => (f.setup!.steps.find((s) => s.id === "first_solve")!.state = "not_done"));
    expect(alignView(waiting).title).toBe("Finding where it points");
    waiting.session!.field!.unsolved_s = 45;
    expect(alignView(waiting).title).toBe("No match with the stars yet");
    // It goes on by itself once it can see: the finder's own focus is the second thought, not the next step.
    expect(alignView(waiting).line).toMatch(/^It keeps trying\./);
    expect(alignView(waiting).main).toBeUndefined();
    expect(alignView(waiting).more[0]!.deed).toBe("finder.start");
  });

  it("is about nothing in the sky, nor about the mount, while nothing on the telescope answers", () => {
    const quiet = facts("siteSet", (f) => {
      mute(f);
      f.setup!.steps.find((s) => s.id === "first_solve")!.state = "not_done";
      f.session!.field!.unsolved_s = 45;
    });
    expect(alignView(quiet)).toMatchObject({ title: "Can't find the finder camera", more: [] });
    expect(alignView(quiet).line).toMatch(/^Check its cable\./);
    quiet.session!.node!.address = "192.168.1.20:50051";
    expect(alignView(quiet).title).toBe("Can't reach the telescope's computer");
  });

  it("tells stars that match nothing from a sky that it can't see", () => {
    const seeing = (stars: number, unsolved_s: number) =>
      alignView(
        facts("siteSet", (f) => {
          f.setup!.steps.find((s) => s.id === "first_solve")!.state = "not_done";
          Object.assign(f.session!.field!, { unsolved_s, fov_deg: null });
          f.session!.node!.stars = stars;
        }),
      ).line;
    expect(seeing(24, 90)).toBe(
      "It sees 24 stars, and keeps trying. If they are soft, focus the finder. If they are sharp dots, its list of stars may be for another lens.",
    );
    for (const line of [seeing(24, 45), seeing(4, 90)])
      expect(line).toMatch(/^It keeps trying\. Check the finder's cap/);
  });

  it("asks for the eyepiece's line-up, and says a camera needs none", () => {
    expect(alignView(facts("swung")).title).toBe("Line up the eyepiece");
    expect(alignView(facts("focused")).title).toBe("No line-up needed");
  });

  it("offers the swing only while it would help", () => {
    expect(swing(facts("focused")).map((a) => a.deed)).toEqual(["align.swing"]);
    expect(swing(facts("swung"))).toEqual([]);
    // It would leave what is being photographed, and that would be the end of it.
    expect(swing(facts("runStacking"))).toEqual([]);
  });
});

describe("moving and looking", () => {
  it("keeps one title from the first landing until it is there, however many small moves that takes", () => {
    const step = (state: "slewing" | "solving" | "correcting") => {
      const v = moveView(
        facts("going", (f) => Object.assign(f.session!.goto!, { state, correction: 2, error_arcsec: 5040 })),
      );
      return `${v.title}: ${v.line}`;
    };
    expect(new Set(["correcting", "slewing", "solving"].map((s) => step(s as "slewing")))).toEqual(
      new Set(["Centring M42: 1.4° off."]),
    );
  });

  it("counts down the way there", () => {
    const v = moveView(facts("going"));
    expect(v.title).toBe("Moving to M42");
    // The way someone would push the tube, from where it is to where it goes.
    const left = toGo(facts("going"))!;
    expect([Math.round(left.turn), Math.round(left.tilt * 10) / 10]).toEqual([-140, -8.5]);
    expect(moveView(facts("solving")).title).toBe("Checking where it landed");
  });

  it("says how far out it came, and offers another try", () => {
    const v = moveView(facts("failed"));
    expect(say(v)).toEqual(["Didn't reach M42", "Try again"]);
    // Trying again can't help while the mount is silent, so what might is said as well.
    const silent = moveView(facts("failed", (f) => (f.session!.mount!.connected = false)));
    expect(silent.line).toMatch(/Is its 12 V on\? Then check the USB cable\. It keeps trying by itself\.$/);
    // Where nothing answers that is one fault, and it is said once. What went wrong before that is still true.
    const quiet = (reason: string) =>
      moveView(
        facts("going", (f) => {
          mute(f);
          f.session!.goto = { ...f.session!.goto!, state: "failed", reason, error_arcsec: null };
        }),
      ).line;
    expect(quiet("mount did not answer")).toMatch(/^Can't find the finder camera\. Check its cable\./);
    expect(quiet("no frame solved after settling")).toMatch(
      /^It can't see enough stars there\..* Can't find the finder/,
    );
    expect(v.line).toBe("It came out 4.5° off. Check the mount for a snag or a slipping clutch.");
  });

  it("lets somebody look where it came close, since the arrows and an eye find it from there", () => {
    const offers = (name: Name, error_arcsec: number) =>
      moveView(
        facts(name, (f) => void (f.session!.goto = { ...facts("failed").session!.goto!, error_arcsec })),
      ).more.map((a) => a.label);
    expect(offers("halted", 900)).toEqual(["Look there", "Another target"]);
    expect(offers("halted", 7200)).toEqual(["Another target"]);
    // A camera has to have it in the picture.
    expect(offers("failed", 900)).toEqual(["Another target"]);
  });

  it("asks about the base once it has come out wrong twice in a row, and not before", () => {
    const { goto: went } = facts("failed").session!;
    const on = { ...went!, state: "slewing" as const, reason: null, error_arcsec: null };
    const seen = (...moves: GoToProgress[]) => moves.reduce<Slips | null>(slips, null);
    const say = (...moves: GoToProgress[]) =>
      moveView(
        facts("failed", (f) => {
          f.session!.goto = moves.at(-1)!;
          f.slips = seen(...moves);
        }),
      );
    // However often the console repeats it, a move that failed is one move.
    expect(say(went!, went!, went!).title).toBe("Didn't reach M42");
    const twice = say(went!, on, on, went!, went!);
    expect(twice).toMatchObject({ title: "It came out 4.5° off again", line: "Was the base moved?" });
    expect(twice.main).toEqual({ deed: "move.again", label: "Try again" });
    expect(twice.more[0]).toEqual({ deed: "mount.moved", label: "I moved the base" });

    // In between it got there, or was kept from it by something that has nothing to do with where it stands.
    const there = { ...on, state: "done" as const };
    const blind = { ...went!, reason: "no frame solved after settling", error_arcsec: null };
    expect(say(went!, on, there, on, went!).title).toBe("Didn't reach M42");
    expect(say(went!, on, blind, on, went!).title).toBe("Didn't reach M42");
    // One that was stopped tells nothing either way.
    expect(say(went!, on, { ...on, state: "halted" as const }, on, went!).title).toBe("It came out 4.5° off again");
    // A few minutes of arc are no moved base.
    const near = { ...went!, error_arcsec: 834 };
    expect(say(near, on, near).title).toBe("Didn't reach M42");
  });

  it("asks the same of a photograph that never got to its target", () => {
    const f = facts("runEnded", (x) => {
      x.slips = { n: 2, on: true };
      x.session!.goto = facts("failed").session!.goto!;
      const run = x.imaging!.run!;
      const why = x.session!.goto.reason;
      const message = `Ended: Track ended and the run with it: ${why}. Check the mount, then start again.`;
      run.ended = { ...run.ended!, reason: "mount_failed", message, saved: false };
      run.subs.stacked = 0;
    });
    expect(shootView(f)).toMatchObject({ title: "It came out 4.5° off again", line: "Was the base moved?" });
    expect(shootView(f).more[0]!.label).toBe("I moved the base");
    // What it photographed before that counts for more than a question.
    f.imaging!.run!.subs.stacked = 12;
    f.imaging!.run!.ended!.saved = true;
    expect(shootView(f)).toMatchObject({ title: "It had to stop" });
  });

  it("says when what goes on was asked for in the chat", () => {
    const asked = (name: Name, by: "page" | "mcp", edit?: (f: Facts) => void) =>
      inTheChat(
        facts(name, (f) => {
          if (f.session!.motion != null) f.session!.motion!.by = by;
          if (f.imaging?.run != null) f.imaging.run.by = by;
          edit?.(f);
        }),
      );
    for (const name of ["going", "solving", "runSlewing", "runCentring", "runStacking"] as const)
      expect([asked(name, "mcp"), asked(name, "page")]).toEqual([true, false]);
    // It has arrived, and the console goes on naming who asked for as long as it follows.
    expect(asked("there", "mcp")).toBe(false);
    expect(asked("runEnded", "mcp")).toBe(false);
    // The photographs of a list are the list's, and it is the list that somebody asked for.
    const list = (by: "page" | "mcp") =>
      asked("runStacking", "page", (f) => {
        f.imaging!.run!.by = "plan";
        f.plan = { by, state: "running", items: [] } as unknown as PlanView;
      });
    expect([list("mcp"), list("page")]).toEqual([true, false]);
  });

  it("never passes a drawn sky off as a real one", () => {
    const of = (edit: (f: Facts) => void) => drawn(facts("there", edit));
    expect(of((f) => (f.setup!.simulated = false))).toBeNull();
    expect(of((f) => (f.setup!.simulated = true))).toBe("Drawn sky, for practice");
    // The mount is a real one then, and really moves.
    expect(of((f) => (f.session!.mount_sky = { tube_alt_deg: 40, zero_counts: null }))).toBe("Drawn sky, real mount");
  });

  it("sends nobody to the mount for a landing that came close", () => {
    const line = (reason: string, off: number | null) =>
      moveView(facts("failed", (f) => void Object.assign(f.session!.goto!, { reason, error_arcsec: off }))).line;
    const slip =
      "the azimuth axis turned 3.6′ but the telescope moved 1.7′: check the mount for a snag or a slipping clutch";
    expect(line(slip, 87)).toBe(
      "It's 87″ away. Try again, and if that fails too, check the mount for a snag or a slipping clutch.",
    );
    expect(line(slip, 834)).toMatch(/^It's 14′ away\. Try again, /);
    // The camera's first photo can put it that far beside where the finder had it, with nothing wrong with the mount.
    expect(line(slip, 3120)).toMatch(/^It's 52′ away\. Try again, and if that fails too, check the mount /);
    expect(line(slip, 7200)).toBe("It came out 2.0° off. Check the mount for a snag or a slipping clutch.");
    expect(line(slip, null)).toMatch(/^The motors turned, but the telescope did not go with them\. Check the mount/);
    expect(line("failed after 5 corrections", 540)).toBe("It couldn't get closer than 9′.");
    // A branch in the way reads like this too.
    expect(line("no frame solved after settling", null)).toBe(
      "It can't see enough stars there. Cloud, dew or a tree, most likely.",
    );
    // There it did see them, and nobody has to look for a tree.
    expect(line("frame 812 solved but was not taken as a sync", null)).toBe(
      "It saw the stars, but isn't sure of its aim yet. Another try usually gets there.",
    );
  });

  it("says where to put your eye", () => {
    const f = facts("there");
    const known = () => ({ name: "Orion Nebula", note: "Wings of light around four close stars" });
    const line = "Centre it in the eyepiece with the arrows.";
    expect(lookView(f, known)).toMatchObject({ title: "Orion Nebula", tag: "M42", line });
    f.setup!.steps.find((s) => s.id === "line_up")!.state = "done";
    expect(lookView(f, known).line).toBe("Wings of light around four close stars. 38° up in the southeast.");
    f.session!.track!.push = { state: "following", ra_deg: 1, dec_deg: 2, at: f.now };
    expect(say(lookView(f))).toEqual(["Holding where you left it", "Back to M42"]);
    expect(lookView(facts("halted")).title).toBe("Not following M42");
  });
});

describe("a move that was cut short", () => {
  const cut = (reason: string, change: (f: Facts) => void = () => {}) =>
    facts("going", (f) => {
      f.session!.goto = { ...f.session!.goto!, state: "halted", reason };
      f.session!.track = { ...f.session!.track!, wanted: false, state: "off" };
      f.session!.mount!.moving = false;
      change(f);
    });

  it("says why when nobody asked for it", () => {
    expect(say(moveView(cut("the observer stopped it")))).toEqual(["Stopped", "Carry on to M42"]);
    const link = moveView(cut("halted by a lost link"));
    expect(say(link)).toEqual(["It stopped by itself", "Carry on to M42"]);
    expect(link.line).toMatch(/mount stopped answering/);
    // Nothing to carry on to by day.
    expect(say(moveView(cut("halted by the Sun guard")))).toEqual(["It stopped by itself", null]);
    expect(moveView(cut("halted by the scope node's watchdog")).line).toMatch(/lost touch for a moment/);
  });

  it("carries on to where it was going, also where something else has been chosen meanwhile", () => {
    const M45 = { id: "Mel 22", messier: "M45", common_names: ["Pleiades"], ra_deg: 56.6, dec_deg: 24.1 };
    const elsewhere = (f: Facts) => (f.session!.target = { ...f.session!.target!, ...M45 });
    const v = moveView(cut("the observer stopped it", elsewhere));
    expect([v.line, v.main?.label]).toEqual(["It was on its way to M42.", "Carry on to M42"]);
    const going = facts("going", (f) => void elsewhere(f));
    expect(moveView(going).title).toBe("Moving to M42");
  });

  it("never says it stopped while the mount is silent", () => {
    const v = moveView(cut("the observer stopped it", (f) => (f.session!.mount!.connected = false)));
    expect(say(v)).toEqual(["Mount not answering", null]);
    expect(v.line).toMatch(/still moving, switch it off/);
    // The mount is not to blame where nothing answers.
    const all = moveView(cut("the observer stopped it", mute));
    expect(say(all)).toEqual(["Can't find the finder camera", null]);
    expect(all.line).toMatch(/^Check its cable\..* If the telescope keeps moving, use the switch on the mount\.$/);
  });

  it("says where to switch the telescope off after a Stop that a silent mount didn't confirm", () => {
    const v = moveView(cut("the observer stopped it", (f) => (f.session!.mount!.connected = false)));
    expect(v.line).toBe(
      "Is its 12 V on? Then check the USB cable. It keeps trying by itself. If the telescope is still moving, switch it off at the mount.",
    );
  });

  it("knows the swing from a trip to a target, though the console no longer names it", () => {
    const swung = (state: "failed" | "halted", reason: string) =>
      facts("swing", (f) => {
        f.session!.goto = { ...f.session!.goto!, state, reason };
        f.session!.motion = undefined;
        f.session!.mount!.moving = false;
      });
    const failed = moveView(swung("failed", "no stars matched"));
    expect([failed.title, failed.main]).toEqual(["The swing didn't work", { deed: "align.swing", label: "Try again" }]);
    const stopped = moveView(swung("halted", "the observer stopped it"));
    expect(stopped.main).toEqual({ deed: "align.swing", label: "Swing again" });
    expect(stopped.more.map((a) => a.label)).toEqual(["Go on without it"]);
  });
});

describe("what the telescope is holding", () => {
  const m44 = { id: "NGC 2632", messier: "M44" } as never;

  it("is named, not what was picked and turned down since", () => {
    const f = facts("there", (x) => (x.session!.target = { ...x.session!.target!, ...(m44 as object) }));
    expect(lookView(f).tag).toBe("M42");
    // Once it holds nothing, the console still says what it was on until then.
    f.session!.track = { ...f.session!.track!, wanted: false, state: "off", ended_reason: "stopped" };
    expect(lookView(f)).toMatchObject({ title: "Not following M42", main: { label: "Go to M42" } });
  });

  it("may be a place with no name", () => {
    const f = facts("there", (x) => (x.session!.track!.target = { id: "here" } as never));
    expect(lookView(f).title).toBe("Holding this spot");
  });

  it("is in the eyepiece only once that has been lined up", () => {
    const lined = (state: "done" | "skipped") =>
      facts("there", (x) => (x.setup!.steps.find((s) => s.id === "line_up")!.state = state));
    expect(lookView(lined("done")).line).toMatch(/^38° up/);
    expect(lookView(lined("skipped")).line).toMatch(/with the arrows/);
  });
});

describe("when Stop is the button", () => {
  it.each<[Name, boolean]>([
    ["going", true],
    ["solving", true],
    ["swing", true],
    ["runSlewing", true],
    ["runCentring", true],
    // Following the sky turns the motors too, but slowly, and that is where it should stay.
    ["there", false],
    ["runStacking", false],
    ["runFocusPause", false],
    ["focused", false],
  ])("%s: %s", (name, on) => expect(stirring(facts(name))).toBe(on));

  it("stays until a tube that was stopped has come to rest", () => {
    const rolling = facts("going", (f) => {
      f.session!.goto = { ...f.session!.goto!, state: "halted" };
      f.session!.track = { ...f.session!.track!, wanted: false, state: "off" };
      f.session!.mount!.moving = true;
    });
    expect(stirring(rolling)).toBe(true);
    rolling.session!.mount!.moving = false;
    expect(stirring(rolling)).toBe(false);
  });
});

describe("once focusing is over", () => {
  /** The camera has been in focus before, at this width, on a Saturday evening three nights ago. */
  const DAY = 86_400;
  type Aid = NonNullable<NonNullable<Facts["imaging"]>["focus"]>["aid"];
  const over = (aid: Partial<NonNullable<Aid>>, change: (f: Facts) => void = () => {}) =>
    facts("focused", (f) => {
      const focus = f.imaging!.focus!;
      focus.aid = { ...focus.aid!, ...aid };
      change(f);
    });
  const focusStep = (f: Facts) => f.setup!.steps.find((s) => s.id === "imaging_focus")!;
  /** The console counts an earlier night's as done, whatever tonight's was. */
  const before = (f: Facts, value: number, daysAgo = 3) => {
    f.imaging!.focus!.record!.earlier = { value, at: f.now - daysAgo * DAY };
    focusStep(f).kept = { what: "focus_record", from: f.now - daysAgo * DAY };
    focusStep(f).state = "done";
  };
  const reopened = (f: Facts, reason: string) => {
    focusStep(f).state = "not_done";
    focusStep(f).reason = reason;
  };

  it("asks whoever turned it when there is nothing to compare with", () => {
    const f = over({ verdict: "no_record" }, (f) => reopened(f, focusStep(f).unavailable!));
    expect(say(focusView(f))).toEqual(["Stars are 3.1 px across", "Sharp enough"]);
    expect(focusView(f).line).toMatch(/no earlier night/);
    expect(stageNow(f)).toBe("focus");
  });

  it("is nobody's who only stands by while a photograph checks it by itself", () => {
    const f = over({ verdict: "good" });
    const [title, main] = say(focusView(f));
    const check = { ...f.imaging!.focus!.aid!, state: "finding" as const, stage: "rough" as const, check: true };
    f.imaging!.focus!.aid = { ...check, since: f.now - 2, star: undefined, ended_reason: undefined };
    const view = focusView(f);
    expect([view.title, view.main?.label]).toEqual([title, main]);
    // Stopping that would end the photograph, and a whole night's list with it.
    expect(view.more.map((m) => m.deed)).not.toContain("focus.stop");
  });

  it("asks nobody who has seen it grow again and was told that it is in focus, until it is measured once more", () => {
    const f = over({ verdict: "no_record" }, (f) => reopened(f, focusStep(f).unavailable!));
    f.sharp = f.imaging!.focus!.aid!.since;
    expect(say(focusView(f))).toEqual(["In focus", "Choose a target"]);
    expect(stageNow(f)).toBe("choose");
    expect(stageNow({ ...f, now: f.now + DAY })).toBe("focus");
    // A photograph that was called off while it checked the focus is no reason to ask. A later focusing is, whether it
    // was measured or broke off, and so is another night, or a record that is sharper.
    const focus = f.imaging!.focus!;
    const wider = { ...focus.aid!, verdict: "clearly_out" as const };
    const later = { ...focus.aid!, since: focus.aid!.since + 600 };
    const none = { verdict: undefined, median: undefined };
    focus.aid = { ...later, ...none, check: true, ended_reason: "stopped" };
    expect(say(focusView(f))).toEqual(["In focus", "Choose a target"]);
    expect(stageNow(f)).toBe("choose");
    expect(stageNow({ ...f, sharp: f.sharp - DAY })).toBe("focus");
    for (const aid of [wider, later, { ...later, ...none, ended_reason: "failed" as const }]) {
      focus.aid = aid;
      expect(stageNow(f)).toBe("focus");
    }
  });

  it("gives tonight's width beside the best there has been", () => {
    const f = over({ verdict: "good", reference: { value: 3, of: "earlier" } }, (f) => before(f, 3));
    expect(say(focusView(f))).toEqual(["In focus", "Choose a target"]);
    expect(focusView(f).line).toMatch(/^3\.1 px across\. Your best is 3\.0, on \w+day\.$/);
    // Those were taken with the optics as they were then, and only whoever changed them knows.
    expect(focusView(f).more.map((m) => m.label)).toEqual(["Focus again", "I changed the optics"]);
    const better = over({ verdict: "good", reference: { value: 3.6, of: "earlier" } }, (f) => before(f, 3.6, 1));
    expect(focusView(better).line).toBe("3.1 px across, your best yet.");
  });

  it("goes by what was just read, though the record keeps the smallest of the night", () => {
    // Refocused later the same night, a little wider: the record still holds the first one.
    const f = over({
      verdict: "slightly_soft",
      median: { value: 3.6, readings: 3 },
      reference: { value: 3.1, of: "tonight" },
    });
    f.imaging!.focus!.record!.tonight = { value: 3.1, at: f.now - 300 };
    expect(say(focusView(f))).toEqual(["A little softer than before", "Choose a target"]);
    expect(focusView(f).line).toBe("3.6 px across. Your best is 3.1, earlier tonight.");
    expect(focusView(f).more.map((m) => m.label)).toEqual(["Focus again"]);
  });

  it("says so when the stars were much smaller before, and takes no for an answer", () => {
    const f = over({ verdict: "clearly_out", reference: { value: 2.2, of: "earlier" } }, (f) => {
      before(f, 2.2, 1);
      reopened(f, "Focus judged clearly_out tonight");
    });
    expect(say(focusView(f))).toEqual(["Softer than before", "Focus again"]);
    // On a bad night turning it again and again is no use.
    expect(focusView(f).line).toMatch(/Your best is 2\.2, last night\. Restless air or a warm mirror does that too\.$/);
    expect(focusView(f).more).toEqual([
      { deed: "focus.skip", label: "Use it anyway" },
      { deed: "optics.changed", label: "I changed the optics" },
    ]);
    expect(stageNow(f)).toBe("focus");
    focusStep(f).state = "skipped";
    expect(focusView(f).title).toBe("In focus");
    expect(stageNow(f)).toBe("choose");
  });

  it("explains a reading that could not go on record, and does not ask for it twice", () => {
    const f = over({ verdict: undefined, median: undefined, whole: { px: 3, stars: 6 } }, (f) => {
      f.imaging!.focus!.record = undefined;
      reopened(f, focusStep(f).unavailable!);
    });
    expect(say(focusView(f))).toEqual(["Too few stars to put on record", "Choose a target"]);
    expect(stageNow(f)).toBe("choose");
    const wide = over({ verdict: "clearly_out", median: undefined }, (f) => {
      f.imaging!.focus!.record = undefined;
      reopened(f, "Focus judged clearly_out tonight");
    });
    expect(say(focusView(wide))).toEqual(["Still a long way out", "Focus again"]);
  });

  it("goes by the reading as well when nothing of it was put on record", () => {
    // In restless air no five photos in a row agree, and the console notes nothing.
    const unkept = (verdict: "good" | "no_record") =>
      over({ verdict }, (f) => {
        f.imaging!.focus!.record = undefined;
        reopened(f, focusStep(f).unavailable!);
      });
    expect(say(focusView(unkept("no_record")))).toEqual(["Stars are 3.1 px across", "Sharp enough"]);
    expect(say(focusView(unkept("good")))).toEqual(["In focus", "Choose a target"]);
  });

  it("does not call it in focus after someone let go half way", () => {
    const f = over({ ended_reason: "stopped", verdict: undefined, median: undefined });
    expect(say(focusView(f))).toEqual(["Focusing stopped early", "Focus again"]);
  });

  it("stays there when one broke off, since the focuser is no longer where it was", () => {
    const f = over(
      { ended_reason: "failed", error: "the scope node is not connected", verdict: undefined, median: undefined },
      (f) => {
        f.imaging!.focus!.aid!.since = f.now - 60;
        f.imaging!.focus!.record!.tonight = { value: 3.1, at: f.now - 600 };
        focusStep(f).state = "done";
      },
    );
    expect(stageNow(f)).toBe("focus");
    expect(say(focusView(f))).toEqual(["Focusing stopped", "Try again"]);
    expect(focusView(f).line).toBe("The telescope's computer dropped out for a moment. It's back now.");
    expect(startView(f, true).main?.deed).toBe("focus.start");
    const gear = f.setup!.steps.find((s) => s.id === "equipment")!;
    [gear.state, gear.missing] = ["not_done", ["scope_node"]];
    expect(focusView(f).line).toBe("The telescope's computer is not connected.");
    // It says why nothing answers now, but not where the focusing had ended for a reason of its own.
    mute(f);
    expect(focusView(f).line).toMatch(/^Can't find the finder camera\./);
    f.imaging!.focus!.aid!.error = "no star was found in the field";
    expect(focusView(f).line).toBe("No star was found in the field.");
  });

  it("goes on from one that broke off once it is passed over, measured, or photographed with", () => {
    const broke = (change: (f: Facts) => void) =>
      over({ ended_reason: "failed", error: "busy", verdict: undefined, median: undefined }, (f) => {
        f.imaging!.focus!.aid!.since = f.now - 60;
        f.imaging!.focus!.record!.tonight = { value: 3.1, at: f.now - 600 };
        focusStep(f).state = "done";
        change(f);
      });
    expect(stageNow(broke(() => {}))).toBe("focus");
    expect(stageNow(broke((f) => (focusStep(f).state = "skipped")))).toBe("choose");
    expect(stageNow(broke((f) => (f.imaging!.focus!.record!.tonight!.at = f.now - 10)))).toBe("choose");
    const stack = (f: Facts, ago: number) =>
      (f.imaging!.stack = { ...facts("runStacking").imaging!.stack!, started_at: f.now - ago, stacked: 4 });
    expect(stageNow(broke((f) => void stack(f, 30)))).toBe("choose");
    expect(stageNow(broke((f) => void stack(f, 900)))).toBe("focus");
    const kept = (ago: number) => (f: Facts) => {
      before(f, 3);
      f.asItWas = f.now - ago;
    };
    expect(stageNow(broke(kept(20)))).toBe("choose");
    expect(stageNow(broke(kept(900)))).toBe("focus");
  });

  it("never says it was measured when it was passed over", () => {
    const skipped = facts("focused", (f) => {
      f.imaging!.focus = { unit: "px" };
      focusStep(f).state = "skipped";
    });
    expect(say(focusView(skipped))).toEqual(["Focus skipped", "Choose a target"]);
    const marked = facts("focused", (f) => void (f.imaging!.focus = { unit: "px" }));
    expect(focusView(marked).title).toBe("Not measured tonight");
  });

  it("says in plain words why the console has set it aside", () => {
    const changed = facts("focused", (f) => {
      f.imaging!.focus = { unit: "px" };
      reopened(f, "The imaging scale changed from 0.55″ to 0.38″ a pixel since the focus record was made");
    });
    expect(focusView(changed).line).toMatch(/^The camera or its spacers have changed/);
    expect(focusView(changed).main?.label).toBe("Start focusing");
    reopened(changed, "the focus aid could not put the imaging camera's settings back: busy");
    expect(say(focusView(changed))).toEqual(["The camera's settings are stuck", "Focus again"]);
    reopened(changed, "Focus judged clearly_out tonight");
    expect(say(focusView(changed))).toEqual(["The focus has slipped", "Focus again"]);
  });

  it("doesn't take the glow of M42, just photographed, for a focus that has slipped", () => {
    const f = facts("runEnded", (f) => {
      f.imaging!.focus = { unit: "px", record: { tonight: { value: 4, at: f.now - 9000 } } };
      reopened(f, "Focus judged clearly_out tonight");
      f.imaging!.run!.focus = { verdict: "clearly_out", reading: 5.6, record: 4, unit: "px" };
    });
    expect(focused(f)).toBe(true);
    expect(say(focusView(f))).toEqual(["In focus", "Choose a target"]);
    // Nor is it to blame where somebody has focused since then, and has left it that wide.
    const wide = { verdict: "clearly_out", median: { value: 5.6, readings: 5 }, since: f.now - 60 } as const;
    const later = { ...f.imaging!.focus!, aid: { ...facts("focused").imaging!.focus!.aid!, ...wide } };
    expect(focused({ ...f, imaging: { ...f.imaging!, focus: later } })).toBe(false);
    // So much wider is not from any glow.
    f.imaging!.run!.focus!.reading = 9;
    expect(focused(f)).toBe(false);
    expect(say(focusView(f))).toEqual(["Softer than before", "Focus again"]);
  });

  it("gives widths in the sensor's pixels, as on the screen where the focuser is turned", () => {
    const f = over({ verdict: "good", median: { value: 2, readings: 3 } }, (f) => {
      f.imaging!.focus = { ...f.imaging!.focus!, unit: "arcsec", arcsec_per_px: 0.5 };
      f.imaging!.focus.record = { tonight: { value: 2, at: f.now - 5 } };
    });
    expect(focusView(f).line).toBe("4.0 px across.");
  });
});

describe("the second night on", () => {
  it("begins with the focus, though the console counts the last one as done", () => {
    const f = facts("nextNight");
    expect(f.setup!.steps.find((s) => s.id === "imaging_focus")!.state).toBe("done");
    expect(stageNow(f)).toBe("focus");
    expect(startView(f, true)).toMatchObject({
      main: { deed: "focus.start", label: "Focus the camera" },
      more: [{ deed: "focus.keep", label: "Use last time's focus" }],
    });
    expect(focusView(f).line).toBe("Any patch of stars, away from a bright nebula. Your best is 3.1 px, last night.");
    expect(focusView(f).more.map((m) => m.deed)).toEqual(["focus.keep"]);
  });

  it("takes last time's when told it still holds, until the next night", () => {
    const f = facts("nextNight", (f) => (f.asItWas = f.now - 60));
    expect(stageNow(f)).toBe("choose");
    expect(focusView(f).title).toBe("Using last time's focus");
    expect(road(f, "choose").find((s) => s.id === "focus")!.state).toBe("done");
    f.asItWas = f.now - 20 * 3600;
    expect(stageNow(f)).toBe("focus");
  });

  it("does not take it after the optics have changed", () => {
    const f = facts("nextNight", (f) => {
      f.asItWas = f.now - 60;
      f.imaging!.focus!.record!.earlier!.set_aside = true;
      const s = f.setup!.steps.find((x) => x.id === "imaging_focus")!;
      s.state = "not_done";
      s.reason = "The optics changed";
    });
    expect(stageNow(f)).toBe("focus");
    expect(focusView(f).line).toMatch(/^The camera or its spacers have changed/);
    expect(focusView(f).more.map((m) => m.deed)).toEqual(["focus.skip"]);
  });

  it("asks no more once photos have been taken", () => {
    const f = facts("nextNight", (f) => {
      f.imaging!.stack = { ...facts("runStacking").imaging!.stack!, started_at: f.now - 3600, stacked: 40 };
    });
    expect(stageNow(f)).toBe("choose");
  });
});

describe("photographing", () => {
  it("lists what comes before the first photo, and how far it has got", () => {
    const list = (name: Name, change?: (f: Facts) => void) => {
      const f = facts(name, change);
      return lead(f, f.imaging!.run!).map((p) => `${p.state} ${p.name}: ${p.words}`);
    };
    expect(shootView(facts("runSlewing"))).toMatchObject({ title: "Moving to M42", quiet: true });
    expect(list("runSlewing")).toEqual([
      "now Go to M42: Left 19°, down 2.1°",
      "ahead Check the focus: ",
      "ahead Centre it: ",
      "ahead Photograph: 8 photos",
    ]);
    expect(list("runCentring").slice(0, 3)).toEqual([
      "done Go to M42: There",
      "done Check the focus: Not measured",
      "now Centre it: 1.1° off",
    ]);
    // It settles again after each nudge towards the middle. That is not going back to the first part.
    expect(list("runCentring", (f) => (f.imaging!.run!.state = "tracking"))[2]).toMatch(/^now Centre it/);
    const long = (seconds: number) =>
      list("runSlewing", (f) => (f.imaging!.run!.settings = { subs: null, duration_s: seconds, keep_subs: true }))[3];
    expect(long(7200)).toMatch(/^ahead Photograph: 2 h, to \d+:\d\d\s[AP]M$/);
    expect(long(43_200)).toBe("ahead Photograph: As long as it can");
  });

  it("puts the star on screen when a run stops to ask about focus, and carries the run on after", () => {
    // Nothing on record: checking again would only ask the same thing again.
    const early = focusView(facts("runFocusPause"));
    expect(say(early)).toEqual(["Focus not measured yet", "Photograph M42"]);
    expect(early.main?.deed).toBe("run.anyway");
    expect(early.more.map((a) => a.label)).toEqual(["Cancel M42"]);
    const turning = facts("runFocusPause", (f) => {
      f.imaging!.focus = structuredClone(nights.found.imaging.focus) as unknown as NonNullable<
        Facts["imaging"]
      >["focus"];
      f.imaging!.focus!.record = { earlier: { value: 3.1, at: f.now - 86_400 } };
      f.imaging!.run!.focus = { verdict: "clearly_out", reading: 6.2, unit: "px" };
    });
    expect(say(focusView(turning))).toEqual(["In focus", "Check, then photograph"]);
    expect(focusView(turning).more.map((a) => a.label)).toContain("Photograph anyway");
    // There is room for one line. Sharp, it has nothing more to say than that.
    turning.imaging!.run!.pause_ends_at = turning.now + 240;
    expect(focusView(turning).line).toMatch(/^As sharp as it gets, .+ Lock the focuser\.$/);
    const noAid = facts("runFocusPause", (f) => (f.imaging!.focus!.aid!.state = "ended"));
    expect(stageNow(noAid)).toBe("shoot");
    expect(say(shootView(noAid))).toEqual(["Focus not measured yet", "Refocus"]);
  });

  /** A photograph stopped for its focus, with a star on show that has had these widths since. */
  const paused = (widths: number[], ends: number, change: (f: Facts) => void = () => {}) =>
    facts("runFocusPause", (f) => {
      f.imaging!.focus = structuredClone(nights.star.imaging.focus) as unknown as NonNullable<
        Facts["imaging"]
      >["focus"];
      f.imaging!.focus!.record = { earlier: { value: 3.1, at: f.now - 86_400 } };
      const star = f.imaging!.focus!.aid!.star!;
      const last = { px: widths.at(-1)!, last_px: widths.at(-1)!, best_px: Math.min(...widths) };
      Object.assign(star, { ...last, history: widths, held: widths.length, lost: 0, found: false, passed: false });
      f.imaging!.run!.focus = { verdict: "slightly_soft", reading: 6.2, unit: "px" };
      f.imaging!.run!.pause_ends_at = f.now + ends;
      change(f);
    });
  const SOFTER = [8, 8.1, 8, 7.9, 8.1, 8.8, 9.7, 10.7, 11.8];

  it("goes on saying why it stopped until the focuser has been turned", () => {
    const asks = /^6\.2 px, 3\.1 last night\. It waits for you until \d+:\d\d\s[AP]M\.$/;
    const still = focusView(paused([8, 8.1, 8, 7.9, 8.1], 540));
    expect(still).toMatchObject({ title: "The stars have gone soft", main: { label: "Check, then photograph" } });
    for (const view of [still, focusView(paused([8], 540))]) expect(view.line).toMatch(asks);
    expect(focusView(paused(SOFTER, 540))).toMatchObject({
      title: "Turn the other way",
      line: "It's getting bigger. The best was 7.9 px.",
    });
  });

  it("tells whoever is turning the focuser when the wait is nearly over", () => {
    // It is called off after a quarter of an hour, and someone at the focuser cannot know that.
    expect(focusView(paused(SOFTER, 240))).toMatchObject({
      title: "Turn the other way",
      line: "M42 waits 4 min more.",
    });
    // A night plan asks for five minutes, and then goes on with the focus as it is.
    const plan = (f: Facts) => void (f.imaging!.run!.by = "plan");
    expect(focusView(paused(SOFTER, 840, plan)).line).toBe("The night goes on in 4 min.");
    expect(focusView(paused(SOFTER, 599, plan)).line).toBe("It's getting bigger. The best was 7.9 px.");
  });

  it("says the first photo is being taken instead of counting none", () => {
    const line = (dropped: Record<string, number>) =>
      shootView(
        facts("runStacking", (f) => {
          delete f.imaging!.stack;
          Object.assign(f.imaging!.run!.subs, { accepted: 0, stacked: 0, dropped });
        }),
      ).line;
    expect(line({})).toBe("Taking the first photo.");
    expect(line({ soft: 2 })).toBe("No photo kept yet, 2 thrown away (soft).");
  });

  it("leads with how long is left", () => {
    const f = facts("runStacking", (x) => {
      const run = x.imaging!.run!;
      run.settings = { subs: null, duration_s: 7200, keep_subs: true };
      run.stacking_since = x.now - 660;
      run.limit_at = x.now + 6540;
    });
    expect(shootView(f)).toMatchObject({
      title: "1 h 49 min left",
      line: expect.stringMatching(/^\d+ photos?, \d+ s of light, none thrown away\./),
    });
    expect(progress(f, f.imaging!.run!).share).toBeCloseTo(660 / 7200, 3);
  });

  it("gives no end to one that goes on as long as it may: only the console knows when that is", () => {
    const f = facts("runStacking", (x) => {
      x.imaging!.run!.settings = { ...x.imaging!.run!.settings, subs: null, duration_s: 43_200 };
      x.imaging!.run!.limit_at = x.now + 43_100;
    });
    expect(progress(f, f.imaging!.run!)).toMatchObject({ left: null, endsAt: null });
    expect(shootView(f).title).toBe("Photographing M42");
    expect(lead(f, f.imaging!.run!).at(-1)!.words).toBe("As long as it can");
  });

  it("carries on in the console's words when they are new to this page", () => {
    const f = facts("runStacking", (x) => {
      x.imaging!.run = { ...x.imaging!.run!, state: "dithering" as never, message: "Dithering between photos" };
    });
    expect(shootView(f)).toMatchObject({ title: "Photographing M42", line: "Dithering between photos." });
  });

  it("works out the end from the pace when a number of photos was asked for", () => {
    const f = facts("runStacking");
    const run = f.imaging!.run!;
    const p = progress(f, run);
    expect(p.stacked).toBeGreaterThan(0);
    expect(p.share).toBeCloseTo(p.stacked / 8, 5);
    expect(p.left!).toBeGreaterThan(0);
  });

  /** 30 photos asked for, 10 in, each 63 s from start to start, and the 11th has just begun. */
  const eleventh = () =>
    facts("runStacking", (x) => {
      const run = x.imaging!.run!;
      run.settings = { subs: 30, duration_s: 43_200, keep_subs: true };
      run.subs = { stacked: 10, dropped: {} };
      run.stacking_since = x.now - 630;
      run.limit_at = x.now + 40_000;
      Object.assign(x.imaging!.stack!, { id: run.folder!.split("/").at(-1), stacked: 10, taken: 10 });
      x.imaging!.frame = { ...x.imaging!.frame!, state: "exposing", requested_at: x.now };
    });
  const left = (f: Facts) => progress(f, f.imaging!.run!).left;

  it("counts down a second each second while a photo is taken", () => {
    const f = eleventh();
    expect(shootView(f).title).toBe("21 min left");
    for (let second = 0; second <= 63; second++) {
      expect(left(f)).toBe(1260 - second);
      f.now += 1;
    }
  });

  it("waits at what the later photos take when one takes longer than those before", () => {
    const f = eleventh();
    for (const later of [63, 64, 200]) {
      f.now = f.imaging!.frame!.requested_at! + later;
      expect(left(f)).toBe(1197);
    }
  });

  it("doesn't jump when the next photo begins before the last one is stacked", () => {
    const f = eleventh();
    f.now += 63;
    f.imaging!.stack!.taken = 11;
    f.imaging!.frame!.requested_at = f.now;
    expect(left(f)).toBe(19 * 60 + 57);
    f.imaging!.run!.subs.stacked = f.imaging!.stack!.stacked = 11;
    expect(left(f)).toBe(19 * 60 + 57);
  });

  it("goes by the exposure before the first photo is in, not by the longest a run may last", () => {
    const f = facts("runStacking", (x) => {
      const run = x.imaging!.run!;
      run.settings = { subs: 30, duration_s: 43_200, keep_subs: true };
      run.subs = { stacked: 0, dropped: {} };
      run.stacking_since = x.now - 2;
      run.limit_at = x.now + 43_198;
      x.imaging!.stack = undefined;
      x.imaging!.settings!.exposure_ms = 12_500;
    });
    expect(shootView(f)).toMatchObject({ title: "6 min left", line: "Taking the first photo." });
    f.imaging!.run!.limit_at = f.now + 120;
    expect(shootView(f).title).toBe("2 min left");
  });

  it("ends in plain words", () => {
    expect(shootView(facts("runEnded"))).toMatchObject({
      title: "M42 is done",
      line: "8 photos, 8 s of light. It still follows M42.",
      tone: "good",
    });
    const pushed = facts("runEnded", (f) => {
      const run = f.imaging!.run as ImagingRun;
      run.ended = { ...run.ended!, reason: "pushed_away", saved: true };
    });
    expect(shootView(pushed).title).toBe("The telescope was pushed");
    const clouded = facts("runEnded", (f) => {
      f.imaging!.run!.ended = { ...f.imaging!.run!.ended!, reason: "subs_failing", saved: true };
    });
    expect(shootView(clouded)).toMatchObject({
      title: "It lost sight of the stars",
      line: "Cloud, dew, or photos too short for enough stars. 8 photos, 8 s of light.",
    });
  });

  it("says why when the mount ended it, without the console's words about Track", () => {
    const of = (why: string, error_arcsec: number | null, state: "failed" | "done" = "failed") =>
      shootView(
        facts("runEnded", (f) => {
          const run = f.imaging!.run!;
          const message = `Ended: Track ended and the run with it: ${why}. Check the mount, then start again.`;
          run.ended = { ...run.ended!, reason: "mount_failed", message, saved: false };
          run.subs.stacked = 0;
          f.session!.goto = { ...facts("failed").session!.goto!, state, reason: why, error_arcsec };
        }),
      );
    const slip =
      "the altitude axis turned 5.0′ but the telescope moved 1.7′: check the mount for a snag or a slipping clutch";
    expect(of(slip, 87)).toMatchObject({
      title: "Didn't reach M42",
      line: "It's 87″ away. Try again, and if that fails too, check the mount for a snag or a slipping clutch.",
      main: { label: "Try again" },
    });
    expect(of("the mount was power-cycled", null, "done")).toMatchObject({
      title: "It had to stop",
      line: "The mount lost power and came back. Nothing was saved.",
    });
    expect(of("tracking ended", null, "done").line).toBe("The telescope stopped following it. Nothing was saved.");
  });

  it("says what became of a photograph even when the part that ended it is gone", () => {
    const f = facts("runEnded", (x) => {
      Object.assign(x.setup!.steps[0]!, { state: "not_done", missing: ["mount"] });
      x.imaging!.run!.ended = { ...x.imaging!.run!.ended!, reason: "link_lost", saved: true };
    });
    expect(stageNow(f)).toBe("shoot");
    expect(shootView(f).title).toBe("The mount stopped answering");
    // Somebody has since put the eyepiece in: that photograph is not tonight's business any more.
    f.session!.session_kind = "visual";
    expect(stageNow(f)).not.toBe("shoot");
  });

  it("offers the way back when a photograph has lost its hold, and only then", () => {
    const run = (state: ImagingRun["state"], change: (f: Facts) => void = () => {}) =>
      facts("runStacking", (f) => {
        f.imaging!.run!.state = state;
        f.session!.goto = undefined;
        change(f);
      });
    const slipped = (f: Facts) => {
      f.session!.track = { ...f.session!.track!, wanted: false, state: "off", ended_reason: "link_lost" };
    };
    for (const state of ["paused_by_tracker", "going_back"] as const) {
      const v = shootView(run(state, slipped));
      expect(v).toMatchObject({
        title: "It stopped following M42",
        main: { deed: "track.on", label: "Go back to M42" },
      });
      expect(v.line).toMatch(/^The mount stopped answering\./);
    }
    // Whenever the mount turns back photos wait for a moment, and that is nothing to say anything about.
    const waits = (seconds: number) => shootView(run("paused_by_tracker", (f) => (f.waits = f.now - seconds)));
    expect(waits(5)).toEqual(shootView(run("stacking")));
    expect(waits(30)).toMatchObject({ title: waits(5).title, tone: "warn" });
    expect(waits(30).line).toMatch(/^5 photos, 5 s of light\. It waits until the telescope is steady again\.$/);
    const pushed = shootView(run("going_back"));
    expect(pushed.title).toBe("The telescope was pushed");
    expect([waits(30).main, pushed.main]).toEqual([undefined, undefined]);
    // Nothing moves while it waits for the tube to be still, so Stop would have nothing to stop.
    expect(stirring(run("going_back"))).toBe(false);
    const back = run("going_back", (f) => (f.session!.goto = structuredClone(nights.going.session.goto) as never));
    expect(shootView(back).title).toBe("Going back to M42");
    expect(stirring(back)).toBe(true);
  });

  it("asks for focus before the first run of a night", () => {
    const f = facts("siteSet", (x) => {
      x.session!.target = nights.going.session.target as unknown as NonNullable<Facts["session"]>["target"];
      delete x.session!.goto_refusal;
    });
    expect(stageNow(f)).toBe("focus");
    expect(after(f).deed).toBe("focus.start");
  });
});

describe("a night plan", () => {
  const item = (name: string, stacked_s = 0, done = false) => ({
    target: name,
    name,
    stacked_s,
    stacked_subs: Math.round(stacked_s / 12.5),
    duration_s: 7200,
    runs: stacked_s > 0 ? 1 : 0,
    failures: 0,
    ...(stacked_s > 0 && { saved_runs: [`2026-01-16T02-00-00Z-${name}`] }),
    done,
  });
  const plan = (state: string, rest: object = {}) =>
    ({
      state,
      alerts: [],
      items: [item("M42", 7200, true), item("M35", 1500), item("M81"), item("M1", 25)],
      expected: [{ item: 2 }],
      next: null,
      current: null,
      ended: null,
      ...rest,
    }) as unknown as Facts["plan"];
  const between = (state: string, rest?: object, change: (f: Facts) => void = () => {}) =>
    facts("runEnded", (f) => {
      f.imaging!.run!.by = "plan";
      f.plan = plan(state, rest);
      // At its end it lets go of the sky.
      if (state === "ended") f.session!.track = { ...f.session!.track!, wanted: false, state: "off" };
      change(f);
    });

  it("keeps the telescope between two of its photographs", () => {
    const f = between("waiting", { next: { at: 1_000_000 } });
    expect(stageNow(f)).toBe("shoot");
    const view = shootView(f);
    expect(view.title).toBe("M81 is next");
    expect(view.line).toMatch(/^It starts at \d+:\d\d\s[AP]M, once it's high enough\.$/);
    expect(view.main).toBeUndefined();
    expect(view.more).toEqual([
      { deed: "run.end", label: "End the night" },
      { deed: "plan.change", label: "Change" },
    ]);
    expect(shootView(between("running", { current: { item: 1 } })).title).toBe("Going on to M35");
    // Asked a moment before M42's own photograph ended, it still names that one.
    expect(shootView(between("running", { current: { item: 0 } })).title).toBe("Going on to the next target");
    // Nothing has been photographed yet: it has only just been started.
    const fresh = [item("M42"), item("M35")].map((i) => ({ ...i, runs: 0 }));
    const start = (current: object | null) => shootView(between("running", { items: fresh, current })).title;
    expect([start(null), start({ item: 1 })]).toEqual(["Starting the night", "Starting with M35"]);
    // The first of them is done, and the plan has not counted it yet.
    expect(start({ item: 0, run: facts("runEnded").imaging!.run!.id })).toBe("Going on to the next target");
  });

  it("speaks of no next one after the last, while the plan has not come to its end yet", () => {
    const { id } = facts("runEnded").imaging!.run!;
    const title = (expected: object[]) =>
      shootView(between("running", { current: { item: 0, run: id }, expected })).title;
    // Until it has counted the last photograph the plan expects that one again, or nothing at all.
    expect([title([{ item: 0 }]), title([])]).toEqual(["Going on", "Going on"]);
    expect(title([{ item: 0 }, { item: 2 }])).toBe("Going on to the next target");
  });

  it("says when it tries again after two that saved nothing, and what to look at meanwhile", () => {
    const view = shootView(between("paused", { next: { at: 1_000_000 } }));
    expect(view).toMatchObject({ title: "Nothing saved, twice in a row", tone: "warn" });
    expect(view.line).toMatch(/^Check for cloud or dew\. It tries again at \d+:\d\d\s[AP]M\.$/);
    const mount = between("paused", {}, (f) => void (f.imaging!.run!.ended!.reason = "mount_failed"));
    expect(shootView(mount).line).toBe("Check the mount for a snag or a slipping clutch.");
    // Without the finder's pictures nobody can tell where it points.
    const blind = between("paused", {}, (f) => {
      f.imaging!.run!.ended!.reason = "mount_failed";
      const rows = f.status!.groups.flatMap((g) => g.rows);
      Object.assign(
        rows.find((r) => r.key === "finder_camera")!,
        { state: "down", words: "No frame for 40 s" },
      );
      f.missed = { finder_camera: f.now - 60 };
    });
    expect(shootView(blind).line).toBe("It needs the finder camera's pictures.");
  });

  it("is ending from the moment its photograph was stopped, and never setting off again", () => {
    const stopped = (run: string) =>
      shootView(
        between("running", { current: { item: 1, run } }, (f) => void (f.imaging!.run!.ended!.reason = "stopped")),
      );
    expect(stopped(facts("runEnded").imaging!.run!.id)).toMatchObject({ title: "Ending the night", more: [] });
    // Gone on with since, what was stopped is an earlier one.
    expect(stopped("another").title).toBe("Going on to M35");
    // Or it is the very same, which was only held up.
    const again = (current: object | null) =>
      between("running", { current, expected: [{ item: 0 }] }, (f) => {
        f.imaging!.run!.ended!.reason = "stopped";
      });
    for (const f of [again({ item: 0, run: "another" }), again(null)])
      expect(shootView(f).title).toBe("Going back to M42");
  });

  it("says who asked for the night, and never that they asked for its end", () => {
    const said = (state: string) => {
      const f = between(state, { by: "mcp" });
      return saidWho(f, shootView(f));
    };
    expect(said("resting")).toMatchObject({ title: "Ending the night" });
    expect(said("resting").line).toBeUndefined();
    expect(said("running")).toMatchObject({ title: "Going on to the next target", line: "Asked for in the chat." });
    // What there is to say goes first.
    const waits = between("waiting", { by: "mcp", next: { at: 1_000_000 } });
    expect(saidWho(waits, shootView(waits)).line).toMatch(/^It starts at/);
  });

  it("says what it is waiting for after the telescope's computer has restarted", () => {
    const alerts = (ago: number) => ({ alerts: [{ kind: "restarted", at: facts("runEnded").now - ago }] });
    expect(shootView(between("running", alerts(30)))).toMatchObject({
      title: "Going back to M81",
      line: "The telescope's computer restarted. This takes about a minute.",
    });
    expect(shootView(between("running", alerts(900))).title).toBe("Going on to the next target");
  });

  it("says that it tries again while the console would not begin the next one", () => {
    const why = "the scope node is not connected; it is tried again every minute for up to five minutes.";
    const refused = { message: `The next imaging run was refused: ${why}`, next: { at: 1_000_000 } };
    const line = `Check the camera's power and cable. It tries again at ${clock(1_000_000)}.`;
    const said = (state: PlanView["state"], more: Partial<PlanView> = {}) => {
      const { title, line, tone, more: acts } = shootView(between(state, { ...refused, ...more }));
      return [title, line, tone, acts.map((a) => a.label).join(", ")];
    };
    expect(said("running")).toEqual(["Can't go on yet", line, "warn", "End the night, Change"]);
    expect(said("paused")).toEqual(["Can't go on yet", line, "warn", "End the night, Focus, Change"]);
    const { items } = between("running").plan!;
    const none = { items: items.map((item) => ({ ...item, runs: 0 })) };
    expect(said("running", none)[0]).toBe("Can't start yet");
  });

  it("says it is putting the telescope away only while it does", () => {
    const go = (f: Facts) => (f.session!.goto = structuredClone(nights.going.session.goto) as never);
    expect(shootView(between("resting", {}, go))).toMatchObject({
      title: "Putting the telescope away",
      line: "The night is over.",
    });
    const message = "The next imaging run was refused: the camera is recording. The imaging plan ended.";
    expect(shootView(between("resting", { message }, go)).line).toBe(
      "The next photograph couldn't start: the camera is recording.",
    );
    expect(shootView(between("resting")).title).toBe("Ending the night");
  });

  it("says in the morning what it got", () => {
    const ended = (reason: string, rested: boolean) =>
      between("ended", { ended: { reason, at: facts("runEnded").now - 60, message: "The parts were busy.", rested } });
    const f = ended("done", true);
    expect(shootView(f)).toMatchObject({
      title: "The night is done",
      line: "It has put itself away and the cooler is off.",
    });
    expect(tonightsRows(planOver(f)!).map((p) => `${p.name} ${p.words} ${p.state}`)).toEqual([
      "M42 2 h, 576 photos done",
      "M35 25 min of 2 h ahead",
      "M81 Nothing ahead",
      "M1 2 photos of 2 h ahead",
    ]);
    expect(shootView(ended("pushed_away", false)).line).toBe("That ended the night. Cap the tube before sunrise.");
    expect(shootView(ended("refused", false))).toMatchObject({
      title: "The night ended early",
      line: "The parts were busy.",
    });
  });

  it("says why the next one would not start, wherever that leaves the list", () => {
    const at = facts("runEnded").now - 60;
    const message =
      "The next imaging run was refused: the camera is recording. The imaging plan ended. Cap the tube before sunrise.";
    const refused = { ended: { reason: "refused", at, message, rested: false } };
    // It had already turned to the next one on the list, so the last photograph is not that of the chosen target.
    const turned = between("ended", refused, (f) => {
      f.session!.target = { ...f.session!.target!, id: "NGC 2168", messier: "M35" };
    });
    expect(stageNow(turned)).toBe("shoot");
    expect(shootView(turned)).toMatchObject({
      title: "The night ended early",
      line: "The next photograph couldn't start: the camera is recording. Cap the tube before sunrise.",
      tone: "warn",
    });
    // The very first of the night, with no photograph before it at all, or an earlier one that was no part of it.
    for (const change of [
      (f: Facts) => void (f.imaging!.run = null as never),
      (f: Facts) => void (f.imaging!.run!.by = "page"),
    ]) {
      const first = between("ended", refused, change);
      expect(stageNow(first)).toBe("shoot");
      expect(shootView(first).title).toBe("The night ended early");
    }
    const none = [item("M42"), item("M35")].map((i) => ({ ...i, runs: 0 }));
    const night = { end: at + 20_000, sunrise: at + 25_000 };
    expect(shootView(between("ended", { ...refused, items: none, night }))).toMatchObject({
      title: "The night couldn't start",
      line: `The first photograph couldn't start: the camera is recording. Cap the tube before ${clock(night.sunrise)}.`,
      main: { deed: "plan.on", label: "Try again" },
    });
  });

  it("is over and done with once the telescope is sent somewhere else", () => {
    const at = facts("runEnded").now - 60;
    const done = (change: (f: Facts) => void) =>
      planOver(between("ended", { ended: { reason: "done", at, message: "", rested: true } }, change));
    expect(done(() => {})).not.toBeNull();
    const following = nights.there.session.track as unknown as NonNullable<Facts["session"]>["track"];
    expect(done((f) => void (f.session!.track = { ...following!, wanted: true }))).toBeNull();
    expect(done((f) => void (f.session!.target = { ...f.session!.target!, id: "Vega", messier: null }))).toBeNull();
    // Another place beside the last target was asked for since, too. The one that was on the list was not.
    const beside = (east: number) => (f: Facts) => {
      f.plan!.items = [{ ...f.plan!.items[0]!, name: "M42 12' E" }];
      f.session!.target = { ...f.session!.target!, id: `M42 ${east}' E`, messier: null };
    };
    expect(done(beside(12))).not.toBeNull();
    expect(done(beside(30))).toBeNull();
    expect(done((f) => void (f.imaging!.run!.started_at = at + 5))).toBeNull();
  });

  it("says when it could not put the telescope away, and by day to cap it now", () => {
    const at = facts("runEnded").now - 60;
    const end = (rested: boolean, more: object) =>
      shootView(between("ended", { ended: { reason: "night_end", at, message: "", rested }, ...more }));
    const failed = "The rest move failed: mount did not answer. Cap the tube before sunrise.";
    const alerts = [
      { kind: "plan_ended", at, message: "" },
      { kind: "rest_failed", at, message: failed },
    ];
    expect(end(false, { alerts })).toMatchObject({
      line: "It went on until dawn. It couldn't put itself away. The mount stopped answering. Cap the tube before sunrise.",
      tone: "warn",
    });
    const up = { night: { end: at - 7200, sunrise: at - 600 } };
    expect(end(false, up).line).toBe("It went on until dawn. If the tube is still open, cap it now.");
    expect(end(true, up)).toMatchObject({
      line: "It went on until dawn. It has put itself away and the cooler is off.",
      tone: "good",
    });
  });

  it("says whose time is left while others are still to come", () => {
    const now = (items: object[]) =>
      facts("runStacking", (f) => {
        f.imaging!.run!.by = "plan";
        f.plan = plan("running", { items, current: { item: 0 } });
      });
    expect(shootView(now([item("M42"), item("M81")])).title).toMatch(/^M42, \d+ (s|min) left$/);
    expect(shootView(now([item("M42")])).title).toMatch(/^\d+ (s|min) left$/);
  });

  /** A mosaic of two and its target by itself as well, each of them with twenty minutes to come. */
  const both = (current: number | null, change: (f: Facts) => void = () => {}) => {
    const request = {
      target: "M42",
      mosaic: { columns: 3, rows: 1, step_arcmin: 19, leave_out: [3] },
      duration_s: 1200,
    };
    const mosaics = [{ name: "M42", columns: 3, rows: 1, step_arcmin: 19, panels: [0, 1, null], request }];
    const items = [
      { ...item("M42 19' E"), panel: { mosaic: 0, number: 1 } },
      { ...item("M42"), panel: { mosaic: 0, number: 2 } },
      item("M42"),
    ];
    const expected = [1, 0, 2].map((item) => ({ item, start: 0, stacking_from: 0, end: 0, until: "share" }));
    return (state: string, name: string, more: Partial<ImagingRun> = {}) =>
      facts(state === "ended" ? "runEnded" : "runStacking", (f) => {
        Object.assign(f.imaging!.run!, { by: "plan", id: "r", target: { id: name, name }, ...more });
        f.session!.target = null;
        f.plan = plan("running", {
          items,
          mosaics,
          expected,
          current: current == null ? null : { item: current, run: "r" },
        });
        change(f);
      });
  };
  const called = (f: Facts) => runName(f, f.imaging!.run!);

  it("knows the middle panel of a mosaic from its target, which has the same name", () => {
    expect(called(both(1)("on", "M42"))).toBe("M42, panel 2 of 3");
    expect(called(both(2)("on", "M42"))).toBe("M42");
    // Of one that is over the plan has noted down whose it was, and it may be at another one by now.
    const saved = (at: number) => (f: Facts) => void Object.assign(f.plan!.items[at]!, { saved_runs: ["r"] });
    expect(called(both(2, saved(1))("ended", "M42"))).toBe("M42, panel 2 of 3");
    expect(called(both(1, saved(2))("ended", "M42"))).toBe("M42");
  });

  it("goes on to the next panel, and not to another target, while the mosaic is not done", () => {
    const title = (at: number | null, name: string, change?: (f: Facts) => void) =>
      shootView(both(at, change)("ended", name)).title;
    expect(title(1, "M42")).toBe("Going on to the next panel");
    // The plan has counted that one, and is at the next.
    const counted = (f: Facts) => {
      Object.assign(f.plan!.items[1]!, { done: true, runs: 1, saved_runs: ["r"] });
      f.plan!.current!.run = "r2";
    };
    expect(title(0, "M42", counted)).toBe("Going on to M42, panel 1 of 3");
    // After the last of them comes another target.
    const last = (f: Facts) => void (f.plan!.expected = f.plan!.expected.slice(1));
    expect(title(0, "M42 19' E", last)).toBe("Going on to the next target");
  });

  it("calls a target that somebody framed by its own name, on a list or not, and lets them have another one", () => {
    const over = (name: string, by: "plan" | "page", list: string[]) => {
      const f = both(null)("ended", name, { by, started_at: facts("runEnded").now - 600 });
      const ended = { reason: "stopped", at: f.now - 86_400, message: "", rested: true };
      f.plan = plan("ended", { items: list.map((name) => item(name)), expected: [], ended });
      return f;
    };
    const framed = "NGC 281 19' W 9.5' N";
    for (const f of [over(framed, "plan", [framed]), over(framed, "plan", ["M81"]), over(framed, "page", [])]) {
      expect(called(f)).toBe("NGC 281");
      const { title, main, more } = shootView(f);
      expect(title).toMatch(/NGC 281/);
      expect(title).not.toMatch(/['\u2032]/);
      expect([main, ...more].map((a) => a?.label)).toContain("Shoot again");
    }
    // Beside nothing that has a name, it is this spot.
    const bare = over("05h34m36.0s -05d18m28s", "page", []);
    expect(called(bare)).toBe("this spot");
    bare.imaging!.run!.ended!.reason = "duration_limit";
    expect(shootView(bare).title).toBe("This spot is done");
  });

  it("names a panel that is on the list no more by its mosaic, which still is", () => {
    const f = both(null)("ended", "M42 19' W");
    expect(called(f)).toBe("One panel of M42");
    // It belongs to its mosaic: nobody is offered another one like it by itself.
    f.plan!.state = "ended";
    Object.assign(f.plan!, { ended: { reason: "stopped", at: f.now - 86_400, message: "", rested: true } });
    f.imaging!.run!.started_at = f.now - 600;
    const { title, main, more } = shootView(f);
    expect(title).toMatch(/^One panel of M42/);
    expect([main, ...more].map((a) => a?.label)).not.toContain("Shoot again");
  });

  it("says of what a power cut ended whose it is: a target, however it was framed, or a panel of one", () => {
    const name = (folder: string, items: object[] = []) =>
      cutOff(
        facts("runEnded", (f) => {
          f.imaging!.run = null as never;
          const at = new Date((f.now - 600) * 1000).toISOString().slice(0, 19).replaceAll(":", "-");
          f.imaging!.unfinished_run = `runs/${at}Z-${folder}`;
          f.plan = plan("running", { items, mosaics: [{ name: "NGC 281" }] });
        }),
      );
    // In a folder's name every mark is a hyphen.
    expect(["NGC-281", "HD-5-W"].map((folder) => name(folder))).toEqual(["NGC 281", "HD 5 W"]);
    for (const [folder, place] of [
      ["NGC-281-19--W-9-5--N", "NGC 281 19' W 9.5' N"],
      ["NGC-281-9-5--E", "NGC 281 9.5' E"],
      ["NGC-281-19--S", "NGC 281 19' S"],
    ] as const) {
      expect(name(folder)).toBe("NGC 281");
      expect(name(folder, [item("M81"), item(place)])).toBe("NGC 281");
      // It is a panel only where the list has it as one.
      const panel = { ...item(place), panel: { mosaic: 0, number: 1 } };
      expect(name(folder, [item("M81"), panel])).toBe("One panel of NGC 281");
    }
    expect(name("05h34m36-0s--05d18m28s")).toBe("this spot");
  });

  /** One of the night's photographs, asked for so many minutes, that the console expects to end in so many. */
  const cut = (until: string, asked: number, left: number, change: (f: Facts) => void = () => {}) =>
    facts("runStacking", (f) => {
      const run = f.imaging!.run!;
      const since = f.now - 600;
      Object.assign(run, { by: "plan", stacking_since: since, limit_at: since + asked * 60 });
      run.settings = { subs: null, duration_s: asked * 60, keep_subs: true };
      const expected = [{ item: 0, start: since - 240, stacking_from: since, end: f.now + left * 60, until }];
      f.plan = plan("running", { items: [item("M42")], current: { item: 0 }, expected });
      change(f);
    });

  it("ends when the target sinks or the night does, although its time isn't up then", () => {
    for (const until of ["set", "dawn"]) {
      const f = cut(until, 44, 12);
      expect(shootView(f).title).toBe("12 min left");
      const p = progress(f, f.imaging!.run!);
      expect(p.endsAt).toBe(f.now + 720);
      expect(p.share).toBeCloseTo(600 / 1320, 5);
    }
    // One that gets all of its time ends with that: what the plan expects can be a few seconds old.
    expect(shootView(cut("share", 44, 12)).title).toBe("34 min left");
    // Nor does one that ends before that, and one with a number of photos may not come to all of them.
    expect(shootView(cut("dawn", 20, 60)).title).toBe("10 min left");
    const photos = (left: number) =>
      shootView(cut("set", 720, left, (f) => void (f.imaging!.run!.settings.subs = 4000))).title;
    expect(photos(12)).toBe("12 min left");
  });

  it("says beforehand how long there will be for it, and until when", () => {
    const words = (until: string, left: number) => {
      const f = cut(until, 44, left);
      return lead(f, f.imaging!.run!).at(-1)!.words;
    };
    expect(words("set", 12)).toMatch(/^12 min, to \d+:\d\d\s[AP]M$/);
    expect(words("share", 12)).toMatch(/^44 min, to \d+:\d\d\s[AP]M$/);
  });

  it("is no news any more once there is another list", () => {
    // At the end of a night the telescope lets go of the sky.
    const off = (f: Facts) => void (f.session!.track = { ...f.session!.track!, wanted: false, state: "off" });
    const changed = between("ready", {}, off);
    expect(justEnded(changed)).toBe(false);
    expect(stageNow(changed)).toBe("choose");
    // One that was on no list is, whatever is planned for later.
    const alone = between("ready", {}, (f) => (off(f), void (f.imaging!.run!.by = "page")));
    expect([justEnded(alone), stageNow(alone)]).toEqual([true, "shoot"]);
  });

  it("speaks of photos that a power cut left on the disk and in no picture", () => {
    const at = facts("runEnded").now - 60;
    const end = (items: object[], more: object = {}) =>
      shootView(between("ended", { ended: { reason: "done", at, message: "", rested: true }, items, ...more })).line;
    const loose = (name: string) => ({ ...item(name, 1200, true), cut_runs: ["2026-12-22T20-40-00"] });
    expect(end([loose("M42"), item("M81", 1200, true)])).toBe(
      "Some photos of M42 are on the disk, not stacked. It has put itself away and the cooler is off.",
    );
    const panels = (cut: number) =>
      [1, 2, 3].map((number) => ({
        ...(number <= cut ? loose(`M31 ${number}`) : item(`M31 ${number}`, 1200, true)),
        saved_runs: ["2026-12-22T21-40-00"],
        panel: { mosaic: 0, number },
      }));
    const request = { target: "M31", mosaic: { columns: 3, rows: 1, step_arcmin: 19 }, duration_s: 1200 };
    const mosaics = [{ name: "M31", columns: 3, rows: 1, step_arcmin: 19, panels: [0, 1, 2], request }];
    expect(end(panels(1), { mosaics })).toBe(
      "All 3 panels are done. Join them on a computer. Some photos of one panel are on the disk, not stacked. It has put itself away and the cooler is off.",
    );
    expect(end([...panels(2), loose("M42")], { mosaics })).toContain(
      "Some photos of M42 and 2 panels are on the disk, not stacked.",
    );
  });

  it("doesn't ask to be left still any longer once it is on its way back", () => {
    const back = (message: string) =>
      shootView(
        facts("runStacking", (f) => {
          Object.assign(f.imaging!.run!, { state: "going_back", message });
          f.session!.mount = { ...f.session!.mount!, moving: false };
        }),
      );
    const pushed = "The telescope was pushed by hand. It goes back to M42 once it has been still for a minute.";
    expect(back(pushed)).toMatchObject({ title: "The telescope was pushed" });
    // It is there after a few seconds, and steady only after some more.
    expect(back("Going back to M42 after a push by hand.")).toMatchObject({
      title: "Going back to M42",
      line: "Photos start again when it's there.",
    });
  });

  it("is no business of an eyepiece night, nor of a photograph begun after it", () => {
    const eyepiece = between("waiting", {}, (f) => (f.session!.session_kind = "visual"));
    expect(stageNow(eyepiece)).not.toBe("shoot");
    const later = between("ended", { ended: { reason: "done", at: 0 } }, (f) => {
      f.plan!.ended!.at = f.imaging!.run!.started_at - 60;
      f.imaging!.run!.by = "page";
    });
    expect(planOver(later)).toBeNull();
    expect(shootView(later).title).toBe("M42 is done");
  });
});

describe("the collimation check", () => {
  const check = (f: Facts) =>
    void (f.imaging!.collimation = {
      state: "running",
      since: f.now,
      exposure_ms: 100,
      photos: 1,
      reading: "starting",
      side: "first",
      good_within_mm: 1,
    });

  it("is the screen on every phone while it runs, and has the camera", () => {
    expect(stageNow(facts("focused", check))).toBe("collimate");
    expect(engaged(facts("focused", check))).toBe(true);
    expect(engaged(facts("focused", (f) => (f.imaging!.collimation = { state: "idle" })))).toBe(false);
  });

  it("takes no photos of the sky", () => {
    const frame = (purpose: string) => (f: Facts) =>
      void (f.imaging!.frame = { id: 1, state: "shown", purpose, exposure_ms: 100 });
    expect(lastPhoto(facts("focused", frame("frame")))).toBeDefined();
    expect(lastPhoto(facts("focused", frame("collimation")))).toBeUndefined();
  });
});
