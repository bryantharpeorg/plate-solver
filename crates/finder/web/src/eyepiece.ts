// What to say to somebody at the eyepiece: what they have in front of them or what has become of it, and what can be
// done from there. Pure, like the guide.
import type { Target } from "./api";
import {
  atMoon,
  broken,
  called,
  centreAgain,
  dazzled,
  goingTo,
  held,
  holding,
  knownAs,
  lost,
  moving,
  pushOnly,
  ringed,
  type Act,
  type Facts,
  type View,
} from "./guide";
import type { Named } from "./framing";
import { moonLine, plainly, underfoot } from "./position";
import { letGo, movedOff, overhead, pushed } from "./pushed";
import { moon, separation } from "./sky/astro";
import { MOON } from "./sky/moon";
import type { Kind, Sight } from "./sky/sights";
import { apart, capital, compass, degrees } from "./words";

/** `steps`: there is room and a use for the button that makes the arrows' steps bigger. */
export interface EyeView extends View {
  steps?: boolean;
}

/** What this page knows of a target by itself. */
type Known = Pick<Sight, "name" | "note">;

const CHOOSE: Act = { deed: "go.choose", label: "Choose a target" };
const NEXT: Act = { deed: "go.choose", label: "Next target" };
const LINE_UP: Act = { deed: "go.align", label: "Line up the eyepiece" };
const LET_GO: Act = { deed: "track.off", label: "Stop following" };
const HOLD: Act = { deed: "track.here", label: "Hold this spot" };

// ---------------------------------------------------------------- where it is

/** In degrees. From farther off it is not that target's sky any more, and nobody wants to hear why it let go of it. */
const NEAR = 5;

/** What it was on until it let go of it, for as long as it stands about there. */
export function letGoOf(f: Facts): Target | null {
  const { track, goto: g, target, pointing } = f.session ?? {};
  if (track?.wanted) return null;
  const held = track?.ended_reason != null ? track.target : null;
  // The chat can send it on since, without having it follow what is there.
  const sent = g?.state === "done" && g.target_id === target?.id ? target : null;
  const was = [held, sent].find(
    (t) =>
      t != null && (pointing == null || separation(pointing.ra_deg, pointing.dec_deg, t.ra_deg, t.dec_deg) <= NEAR),
  );
  return was == null || was.id === "here" ? null : was;
}

/** What it stands on, by its name. A place that nobody has named is only this spot, and has none. */
function named(f: Facts, target: Target | null | undefined): string {
  const at = knownAs(f, target);
  return at === "" || underfoot(at) === "this spot" ? "" : plainly(at);
}

/** What it keeps in the eyepiece, by its name. None for a bare spot, or where a hand has left it. */
export function keeps(f: Facts): string {
  const { track } = f.session ?? {};
  return track?.wanted && track.push == null ? named(f, track.target) : "";
}

/** The place the eyepiece is at, whether anything holds it there or not. Null while nobody knows. */
export function spot(f: Facts): { id: string; ra: number; dec: number } | null {
  const { track, pointing: p } = f.session ?? {};
  const [on, push] = track?.wanted && track.target?.id !== "here" ? [track.target, track.push] : [];
  // With a hand on the tube it is wherever the finder camera sees it is.
  if (on != null && push?.state !== "moving") {
    const at = push ?? on;
    return { id: knownAs(f, on), ra: at.ra_deg, dec: at.dec_deg };
  }
  if (lost(f) && !track?.wanted) return null;
  return p != null ? { id: knownAs(f, on ?? letGoOf(f)), ra: p.ra_deg, dec: p.dec_deg } : null;
}

/** "33° up in the southeast", or as much of that as is known. */
function height(f: Facts, brief = false): string | null {
  const { alt_deg: up, az_deg: az } = f.session?.pointing ?? {};
  if (up == null) return null;
  return `${degrees(up)} up${az != null && !brief ? ` in the ${compass(az)}` : ""}`;
}

/** "Orion": what the stars there are called. */
const region = (f: Facts): string | null =>
  (f.session?.track?.wanted ? f.session.track.here?.constellation?.name : null) ??
  f.shown?.report.pointing?.constellation?.name ??
  null;

/** "In Orion, 41° up in the southeast." */
const whereabouts = (f: Facts, brief = false) => {
  const [stars, up] = [region(f), height(f, brief)];
  return stars != null ? `In ${[stars, up].filter(Boolean).join(", ")}.` : up != null ? `${up}.` : undefined;
};

// ---------------------------------------------------------------- the arrows, and holding a bare spot

/** The console holds no spot by what it saw longer ago than this, in seconds. */
const FRESH_S = 5;

/** It can be told to stay on what it sees this moment. */
export function holdable(f: Facts): boolean {
  const { pointing: p, mount, min_alt_deg: low = 15 } = f.session ?? {};
  if (p == null || mount?.connected !== true || pushOnly(f) || holding(f) || moving(f)) return false;
  return p.source !== "upload" && f.now - p.time <= FRESH_S && (p.alt_deg ?? 90) >= low;
}

/** A press of an arrow does something: it follows what it is on, or can take hold of it first. */
export function steerable(f: Facts): boolean {
  const { track, mount } = f.session ?? {};
  if (pushOnly(f) || moving(f)) return false;
  if (!holding(f)) return mount?.connected === true;
  return track?.state === "tracking" && track.push?.state !== "moving" && movedOff("it", f) == null;
}

/** Why it would not hold the spot, or take a step from it, for somebody who has never read the console's log. */
export function unheld(reason: string): string {
  // The first time that it follows the sky it measures how much slack the mount has, and takes no step meanwhile.
  if (/not tracking yet/i.test(reason)) return "It is still taking up the mount's slack. Try again in a minute";
  if (/already (moving|running)|mount is moving|still settling/i.test(reason))
    return "It is still settling. Try again in a few seconds";
  // The page has its own words for this one, and offers the way out of it.
  if (/once round its cable/i.test(reason)) return reason;
  if (/no path/i.test(reason)) return "It can't go any further that way";
  if (/live solve|no sync/i.test(reason)) return "It can't see the stars just now. Try again once it does";
  if (/below the (horizon|minimum)/i.test(reason)) return "It points too low to follow the sky from there";
  if (/\bSun\b/.test(reason)) return "The Sun is up, or too close to where it points";
  if (/power-cycled/.test(reason)) return "The mount lost power and came back. It has to find its place first";
  if (/no mount/i.test(reason)) return "The mount doesn't answer. Check its power and its cable";
  return "The mount won't do that just now. Try again in a few seconds";
}

// ---------------------------------------------------------------- what is said

export function lookView(f: Facts, known: (id: string) => Known | null = () => null): EyeView {
  const track = f.session?.track;
  if (pushOnly(f)) return byHand(f);
  if (dazzled(f))
    return {
      ...atMoon,
      // How far beside the finder the eyepiece looks, nobody has told it.
      ...(!ringed(f) && { line: "It should be about there. The Moon is too bright for the finder to check." }),
      main: NEXT,
      more: [orLineUp(f, centreAgain)],
      steps: steerable(f),
    };
  if (!track?.wanted) return standing(f);
  const target = held(f);
  // Told to hold wherever it was pointing, or sent to a bare place in the sky, it holds one with no name.
  const name = named(f, target);
  // Moved off that, a place is one again.
  const from = target?.id === "here" ? "" : called(f, target);
  // It gives way to a hand, whatever it is on, and needs nothing from anybody until it is let go.
  const said = pushed(track.push, from, f);
  if (said != null && track.push?.state === "moving") return { ...said, tone: "busy", more: [] };
  if (said != null)
    return {
      ...said,
      line: said.line ?? whereabouts(f),
      tone: "plain",
      main: from !== "" ? { deed: "track.back", label: `Back to ${from}` } : CHOOSE,
      more: [from !== "" ? NEXT : LET_GO],
      steps: true,
    };
  if (track.state === "keyhole_wait") return { ...overhead(name), tone: "busy", more: [NEXT] };
  if (track.state !== "tracking")
    return {
      title: name !== "" ? `On ${name}` : "Holding this spot",
      line: track.state === "restarting" ? "Taking hold of it again." : "Taking hold of it.",
      tone: "busy",
      more: [NEXT],
    };
  const off = movedOff(from, f);
  if (off != null)
    return { ...off, tone: "plain", main: { deed: "track.back", label: `Back to ${from}` }, more: [NEXT] };
  return name !== "" ? following(f, target!, name, known(name)) : holdingSpot(f, target!);
}

const orLineUp = (f: Facts, then: Act): Act => (ringed(f) ? then : LINE_UP);
/** Until the eyepiece is lined up, whether anything is in there is anyone's guess. */
const BRING = "Centre it in the eyepiece with the arrows.";

/** It sinks out of the sky that the telescope reaches, and there is a while yet to look at it. */
function sinking(f: Facts, target: Target, name: string): EyeView | null {
  // What it says of the sky is about what was chosen last, and that is not always what it holds.
  const { guidance, target: chosen } = f.session ?? {};
  if (target.id !== chosen?.id || guidance?.class !== "too_low") return null;
  const up = height(f);
  return {
    title: `${capital(name || "this spot")} is getting low`,
    line: up != null ? `Look now. It's ${up}.` : "Look now.",
    tone: "warn",
    main: NEXT,
    more: [orLineUp(f, LET_GO)],
    steps: true,
  };
}

/** It is on a target and keeps it there. */
function following(f: Facts, target: Target, name: string, known: Known | null): EyeView {
  const low = sinking(f, target, name);
  if (low != null) return low;
  const [up, more] = [height(f), [orLineUp(f, LET_GO)]];
  // It goes on by itself. That there is a way to have it in the middle again matters more than how to let go of it.
  if (knownAs(f, target) === MOON)
    return {
      title: "The Moon",
      line: ringed(f) ? moonLine(target.id, moon(f.now).lit, up, f.session!.site!, f.now) : BRING,
      tone: "good",
      main: NEXT,
      more: [orLineUp(f, centreAgain)],
      steps: true,
    };
  const called = known?.name || target.common_names?.[0];
  return {
    ...(called ? { title: called, tag: name } : { title: name }),
    line: ringed(f) ? sentences(known?.note, up) || "In the eyepiece." : BRING,
    tone: "good",
    main: NEXT,
    more,
    steps: true,
  };
}

const sentences = (...said: (string | null | undefined)[]) =>
  said
    .filter(Boolean)
    .map((s) => `${s}.`)
    .join(" ");

const holdingSpot = (f: Facts, target: Target): EyeView =>
  sinking(f, target, "") ?? {
    title: "Holding this spot",
    line: whereabouts(f),
    tone: "good",
    main: CHOOSE,
    more: [orLineUp(f, LET_GO)],
    steps: true,
  };

/** To that once more, unless it is too low by now, or too close to the Sun. */
function goTo(f: Facts, to: Named, gone = false): Pick<EyeView, "main" | "more"> {
  const { guidance, target } = f.session ?? {};
  const hold = holdable(f) ? [HOLD] : [];
  const shut = gone || (target?.id === to.id && guidance != null && guidance.class !== "pointable");
  return shut
    ? { main: CHOOSE, more: hold }
    : { main: { deed: "move.again", label: `Go to ${called(f, to)}` }, more: [...hold, NEXT] };
}

/** Nothing turns it with the sky. */
function standing(f: Facts): EyeView {
  const was = letGoOf(f);
  if (was == null) {
    const [stars, up] = [region(f), height(f)];
    // Whoever pushes it now goes unseen, so it says no longer what it is pointing at.
    if (lost(f))
      return {
        title: "Can't see the stars",
        line: "So it doesn't know where it points. Check the finder's cap, and for a tree or cloud in the way.",
        tone: "warn",
        main: CHOOSE,
        more: ringed(f) ? [] : [LINE_UP],
        steps: steerable(f),
      };
    // Stopped on its way to something, it can go on to that.
    const to = broken(f) && called(f, goingTo(f)) !== "" ? goingTo(f) : null;
    return {
      title: stars != null ? `In ${stars}` : "Standing still",
      line: sentences(up, "The stars drift through the view"),
      tone: "plain",
      ...(to != null ? goTo(f, to) : { main: CHOOSE, more: !ringed(f) ? [LINE_UP] : holdable(f) ? [HOLD] : [] }),
      steps: steerable(f),
    };
  }
  const { track, pointing: p } = f.session ?? {};
  const name = called(f, was);
  const off = p != null ? separation(p.ra_deg, p.dec_deg, was.ra_deg, was.dec_deg) : undefined;
  return {
    ...letGo(name, track, off),
    tone: "warn",
    ...goTo(f, was, /^(too_low|sun_up)$/.test(track?.ended_reason ?? "")),
  };
}

/** A night without motors: it stands wherever a hand has left it. */
const byHand = (f: Facts): EyeView => ({
  title: "Pointed by hand",
  line: lost(f)
    ? "It can't see the stars, so it doesn't know where. Check the finder's cap, and for a tree or cloud in the way."
    : sentences(whereabouts(f, true)?.slice(0, -1), "The stars drift through"),
  tone: lost(f) ? "warn" : "plain",
  main: CHOOSE,
  more: ringed(f) ? [] : [LINE_UP],
});

// ---------------------------------------------------------------- another name in the view

export const KIND: Record<Kind, string> = {
  galaxy: "Galaxy",
  nebula: "Nebula",
  cluster: "Star cluster",
  globular: "Globular cluster",
  planetary: "Planetary nebula",
  remnant: "Remains of a star",
  star: "Star",
  planet: "Planet",
  moon: "Moon",
};

/** An eyepiece takes in about half a degree. What is this close to its middle, in degrees, is in there too. */
export const EYE = 0.25;

/** Somebody has tapped a name on the picture. Nothing has moved yet. */
export function namedView(f: Facts, thing: Pick<Sight, "id" | "name" | "kind" | "ra" | "dec">): EyeView {
  const at = spot(f);
  const off = at != null ? separation(at.ra, at.dec, thing.ra, thing.dec) : null;
  const on = keeps(f);
  const from = on !== "" ? ` from ${on}` : " away";
  return {
    ...(thing.name !== "" && thing.name !== thing.id ? { title: thing.name, tag: thing.id } : { title: thing.id }),
    line: sentences(
      `${KIND[thing.kind]}${off != null ? `, ${apart(off * 3600)}${from}` : ""}`,
      off != null && off <= EYE && ringed(f) ? "In the same view" : null,
    ),
    tone: "plain",
    main: { deed: "go.choose", label: `${pushOnly(f) ? "Push it" : "Go"} to ${thing.id}` },
    more: [],
  };
}
