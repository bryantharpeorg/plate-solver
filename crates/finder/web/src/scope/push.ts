// Pushing the telescope to its target by hand. The console says how far off that is and which way, by the stars of the
// finder camera. This turns it into what somebody with both hands on the tube wants to hear: which way, how near, and
// when it is there. Pure: words and degrees.
import type { Guidance, ObservingSession } from "../api";
import { called, camera, knownAs, pushing, ringed, type Act, type Facts, type View } from "./guide";
import { separation } from "./sky/astro";
import { MOON } from "./sky/moon";
import { capital, clock, degrees, span } from "./words";

export type Reach = "far" | "nearly" | "on";

/**
 * How near counts as nearly there, and as there, in degrees. Each is given up later than it is reached, so that a hand
 * that shakes does not make the words flicker. A quarter of a degree from its middle is still inside the eyepiece.
 */
const NEARLY = { in: 2, out: 2.3 };
const ON = { in: 0.25, out: 0.4 };

/** How far it is from there, by the distance on the sky alone: high up a large turn of the base is a small way. */
export function reached(was: Reach | null, off: number): Reach {
  if (off < (was === "on" ? ON.out : ON.in)) return "on";
  return off < (was == null || was === "far" ? NEARLY.in : NEARLY.out) ? "nearly" : "far";
}

/** Within so many degrees the map shows what the finder camera sees, instead of the sky from the horizon up. */
const CLOSE = { in: 3, out: 4 };
export const close = (was: boolean, off: number) => off < (was ? CLOSE.out : CLOSE.in);

/**
 * Where to, by what the console has just said. Without motors to send there, the chat or another phone can only choose
 * something else, and that is where it is pushed to from then on.
 */
export function leading(f: Facts, { target }: Pick<ObservingSession, "target">, now: number): Facts["toward"] {
  return target != null && pushing(f) && target.id !== f.toward?.id ? { id: target.id, at: now } : f.toward;
}

export interface Way {
  /** What the console says of the way there, by the newest it has seen. */
  guidance: Guidance | undefined;
  /** How far off it is, in degrees. Null while the finder camera sees no stars it knows. */
  off: number | null;
}

/** The finder camera's reports come several times a second, and the rest of what the console says once. */
export function wayTo(f: Facts): Way {
  const { live, session: s } = f;
  // One from before the target was chosen is about another one.
  const newer = live?.guidance != null && live.time > Math.max(s?.pointing?.time ?? 0, f.toward?.at ?? 0);
  const guidance = newer ? live.guidance : s?.guidance;
  return { guidance, off: guidance?.stale ? null : (guidance?.separation_deg ?? null) };
}

// ---------------------------------------------------------------- standing still

export interface Rest {
  /** Where the tube points over the ground, in degrees, and since when. */
  alt: number;
  az: number;
  since: number;
}

/** What a hand on the tube shakes it by, in degrees, is no push. */
const SHAKEN = 0.05;

/**
 * Whether it has been moved, as one report after another tells where it points. The sky drifts by all the while, so
 * what counts is where it points over the ground.
 */
export function resting(was: Rest | null, at: { alt: number; az: number }, time: number): Rest {
  return was != null && separation(was.az, was.alt, at.az, at.alt) < SHAKEN ? was : { ...at, since: time };
}

/**
 * The finder camera's picture is new only every few seconds, so while the tube moves the stars on it are not where they
 * are. It is worth seeing once the tube has stood for this long, in seconds, and the picture is one of since then.
 */
const STOOD_S = 5;
/** A tube that moves smears the stars, and reports without a match, for so many seconds, are all there is to tell by. */
const SMEARED_S = 1.5;
export function settled(rest: Rest | null, { live, shown, matched, now }: Facts): boolean {
  if (rest == null || live == null || shown == null || matched == null) return false;
  return now - rest.since >= STOOD_S && shown.time >= rest.since && live.time - matched < SMEARED_S;
}

// ---------------------------------------------------------------- what is said

/** Silent for longer than this, in seconds, and holding still is not what it needs. */
const BLIND_S = 30;

const OTHER: Act = { deed: "go.choose", label: "Another target" };
/** Nobody has to go where they once meant to. */
const AROUND: Act = { deed: "push.end", label: "Look around" };

/** `note`: what to look for in the eyepiece, where this page knows. */
export function pushView(f: Facts, { guidance, off }: Way, reach: Reach | null, note?: string): View {
  const name = called(f, f.session?.target);
  const shut = guidance != null ? noWay(guidance, capital(name), f.now) : null;
  if (shut != null) return shut;
  if (off == null || reach == null) {
    const seen = Math.max(f.matched ?? 0, f.session?.pointing?.time ?? 0);
    return {
      title: "Hold still",
      ...(f.now - seen > BLIND_S && {
        line:
          knownAs(f, f.session?.target) === MOON
            ? "Beside the Moon it is too bright for the finder. Go the rest of the way by eye."
            : "It can't see the stars. Check the finder's cap, and for a tree or cloud in the way.",
      }),
      tone: "busy",
      more: [OTHER],
    };
  }
  if (reach === "far") return { title: `Push it to ${name}`, tone: "plain", more: [OTHER, AROUND] };
  if (reach === "nearly") return { title: "Nearly", line: `${degrees(off)} to go.`, tone: "plain", more: [OTHER] };
  const next: Act = { deed: "go.choose", label: "Next target" };
  // How far off it is counts from where the eyepiece looks. Until that is known it is only somewhere about.
  if (!camera(f) && !ringed(f))
    return {
      title: `Close to ${name}`,
      line: "The eyepiece isn't lined up yet, so look around for it.",
      tone: "good",
      main: next,
      more: [{ deed: "go.align", label: "Line up the eyepiece" }],
    };
  const drifts = "It drifts out in a minute or two.";
  const on: View = { title: `On ${name}`, line: drifts, tone: "good", main: next, more: [] };
  if (camera(f)) return { ...on, main: { deed: "frame.look", label: "New photo" }, more: [next] };
  return note != null && note !== "" ? { ...on, line: `${note}. ${drifts}` } : on;
}

/** Farther ahead than this, in seconds, it is not for tonight any more. */
const TONIGHT_S = 12 * 3600;

/** Why there is no way there now, and when there will be one. */
function noWay(g: Guidance, name: string, now: number): View | null {
  const say = (title: string, line: string): View => ({ title, line, tone: "warn", main: OTHER, more: [] });
  if (g.class === "sun_guard") return say(`${name} is too close to the Sun`, "It gives no directions there.");
  if (g.class !== "too_low" && g.class !== "below_horizon") return null;
  const low = g.class === "too_low" ? `${name} is too low` : `${name} isn't up`;
  if (g.never) return say(low, "It never gets high enough here.");
  if (g.rise == null) return say(low, "It gives no directions until that is higher.");
  return say(
    low,
    g.rise - now > TONIGHT_S
      ? "It doesn't get high enough again tonight."
      : `High enough at ${clock(g.rise)}, in ${span(g.rise - now)}.`,
  );
}

// ---------------------------------------------------------------- the sound

/** From one beep to the next, in seconds: from more than one a long way off to a quick patter when it is there. */
export function pace(off: number): number {
  const [slow, quick, far] = [1.4, 0.16, 30];
  // Each halving of the distance is heard as much as the one before it.
  const part = Math.log(Math.max(off, ON.in) / ON.in) / Math.log(far / ON.in);
  return quick + (slow - quick) * Math.min(1, part);
}
