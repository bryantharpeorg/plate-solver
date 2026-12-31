// What is next. The console already knows the state of the night; this turns it into a
// line that says what is going on, a reason, and one button for whatever is true right now,
// so nobody has to know the order of work. Pure: the server's answers in, words and deeds out. Nothing
// here talks to the network or draws.
import {
  planActive,
  type Accessory,
  type CalibrationSet,
  type GoToProgress,
  type ImagingFocusAid,
  type ImagingFrame,
  type ImagingRun,
  type ImagingView,
  type LiveReport,
  type ObservingSession,
  type PlanView,
  type SetupStep,
  type SetupView,
  type StackView,
  type StatusView,
} from "./api";
import { inTheWay, triesAgain, whileAlone } from "./alone";
import { whilePlain, type Grown } from "./bare";
import { doneView, type Whose, type Witness } from "./done";
import { soFar, type Recent } from "./during";
import { nothingYet, slow, type Retry, type Search } from "./faint";
import { liningUp, type Lined } from "./finderline";
import { exactly, framed, itself, SPOT, type Named } from "./framing";
import {
  byHandTonight,
  coolingAgain,
  gear,
  gearUp,
  gone as fellSilent,
  helpWith,
  homeless,
  silence,
  type Cooled,
  type Drift,
  unheard,
} from "./gear";
import { besideWhich } from "./glow";
import { goesOnFrom, leftAt, type Row } from "./got";
import { lastLook, lastLookView, type Look } from "./lastlook";
import { nightsOf, pictured, placeOf, tally } from "./mosaic";
import { asks, inItsGlow, waits, whyItGoesOn, type GoesOn } from "./pause";
import { begunAt as startOf, photographed } from "./photographed";
import { isMoon, plainly, underfoot } from "./position";
import { goesFurther, nameOf, somethingLeft, unfinished } from "./several";
import { separation } from "./sky/astro";
import { MOON } from "./sky/moon";
import { listName, nearby } from "./sky/nearby";
import { glows } from "./sky/sights";
import { bestOf, between, matches, settling, SMALL, softest, UNTURNED, widthNow, type Turned } from "./soft";
import { leftOf, turn, type Swing } from "./swing";
import { course, heading, narrowest, shownOf, type Widths, widthsOf } from "./width";
import { apart, capital, clock, count, every, join, onNight, sentence, span, way, whenKept } from "./words";

export interface Facts {
  /** The console answered its last read. */
  online: boolean;
  /** The console's clock, in Unix seconds. */
  now: number;
  setup: SetupView | null;
  status: StatusView | null;
  session: ObservingSession | null;
  imaging: ImagingView | null;
  /** Tonight's list of targets to photograph in turn, when somebody has made one. */
  plan?: PlanView | null;
  /** What else is plugged into the telescope's computer, or null until the console has said so. */
  accessories?: Accessory[] | null;
  /** What tonight's lists have each photographed, as far as this phone has seen. */
  kept?: Row[];
  /** The photograph on show is a list of one to the console, and this is what that says of it. */
  alone?: PlanView | null;
  /** This page has told a paused run to carry on, and the run has not said so yet. */
  carriedOn?: boolean;
  /** The page answers a paused run by itself, or has done so. */
  goesOn?: GoesOn | null;
  /** When someone said, on this phone, that an earlier night's focus will do. */
  asItWas?: number;
  /** When the focusing began that was let go of where this phone said that it was in focus. */
  sharp?: number;
  /** What the camera's photos have shown while it looks for a star to focus on. */
  search?: Search;
  /** The focusing is being begun again, with photos of another length. */
  retry?: Retry | null;
  /** Somebody has let go of the focuser, and the camera is not done yet. */
  look?: Look | null;
  /** How wide the star being focused was in each photo this phone has seen of it. */
  widths?: Widths;
  /** The last star, as `starOf` names it, that the console measured together with another. */
  two?: string | null;
  /** When this phone last had the telescope hold whatever it pointed at. */
  heldHere?: number;
  /** Which way round the telescope turns on its way, as far as this phone has seen. */
  swing?: Swing | null;
  /** When each part that is down now was first seen down, by the console's clock. */
  missed?: Record<string, number>;
  /** What the console makes of the finder camera's view, while a screen shows it. */
  live?: LiveReport | null;
  /** The same of the last picture of its that was on show and had stars the console knew. */
  shown?: LiveReport | null;
  /** When it last matched the stars there, by the console's clock. */
  matched?: number | null;
  /** Where somebody is pushing the telescope by hand, as it was asked for on this phone, and when that was. */
  toward?: { id: string; at: number } | null;
  /** The finder camera's stars as its focuser is turned. */
  finderTurned?: Turned;
  /** The finder camera is finding itself another exposure, and nothing is measured meanwhile. */
  relit?: "shorter" | "longer" | null;
  /** How fast the photos of the darks or flats that are being taken come in, as far as this phone has seen. */
  pace?: Pace | null;
  /** How the camera is getting on to the temperature it is to be kept at, as far as this phone has seen. */
  chilling?: Chilling | null;
  /** What came of the last photos of the stack that is going on, as far as this phone has seen. */
  recent?: Recent | null;
  /** Since when a photograph takes no photos, because the telescope is not steady. */
  waits?: number | null;
  /** What the finder saw when the last photograph ended. */
  witness?: Witness | null;
  /** Whose the console's last picture is. */
  whose?: Whose | null;
  /** The stack whose finished picture a later photo has taken the place of. */
  passed?: string | null;
  /** When somebody ended the night on this phone. */
  closed?: number | null;
  /** When the list ended that goes on once the camera is focused: this phone was asked for both. */
  resume?: number | null;
  /** When the camera's cooler was last seen to be on, and what it was to keep it at. */
  cooled?: Cooled | null;
  /** When this phone last switched it on again for a photograph. */
  again?: number | null;
  /** How fast a recording fills, as far as this phone has seen. */
  filling?: Filling | null;
  /** What the camera's temperature was a minute or two ago, whatever it is kept at. */
  drift?: Drift | null;
  /** Since when nothing has kept the finder camera from its stars but the sky, as far as this phone has seen. */
  clearSince?: number;
  /** Moves that came out wrong, one after the other. The console only knows of the last. */
  slips?: Slips | null;
  /** How the stack that is going on has grown, as far as this phone has seen. */
  grown?: Grown | null;
  /** Where the camera looks in the finder's picture, while somebody turns the finder's screws. */
  lined?: Lined | null;
}

/** How far the camera was from that temperature, in degrees, and when: at first, and the last time it was half a degree nearer. */
export interface Chilling {
  to: number;
  first: [off: number, at: number];
  last: [off: number, at: number];
  /** When the camera was last asked. */
  now: number;
}

/** The first and the last of a set of photos that this phone has seen come in: how many there were, and when. */
export interface Pace {
  of: string;
  first: [photos: number, at: number];
  last: [photos: number, at: number];
}

/** How many moves in a row the telescope did not turn as far as its motors did, and whether the last of them is still on show. */
export interface Slips {
  n: number;
  on: boolean;
}

/** A recording every ten seconds of the last two minutes: how many frames there were, and when the last of them came. */
export interface Filling {
  of: string;
  at: [frames: number, at: number][];
}

/**
 * The parts of a night, in order. `mosaic` is for the panels round one target. `add` and `night` are for several
 * targets in one night: picking them, and how the night is shared out. `move` and `look` / `shoot` are the end of
 * the road. `darks` is for darks and flats, which can be taken at any time.
 */
export type Stage =
  | "start"
  | "focus"
  | "align"
  | "choose"
  | "mosaic"
  | "add"
  | "night"
  | "move"
  | "look"
  | "aim"
  | "shoot"
  | "darks"
  | "collimate";

/** Everything a button can do. The page's actions module carries each one out. */
export type Deed =
  | "go.start"
  | "go.focus"
  | "go.align"
  | "go.choose"
  | "go.look"
  | "go.night"
  | "go.shoot"
  | "go.darks"
  | "go.flats"
  | "focus.start"
  | "focus.finish"
  | "focus.stop"
  | "focus.another"
  | "focus.skip"
  | "focus.keep"
  | "focus.beside"
  | "focus.back"
  | "finder.start"
  | "finder.finish"
  | "finderline.start"
  | "finderline.stop"
  | "align.swing"
  | "align.skip"
  | "move.again"
  | "track.on"
  | "track.off"
  | "track.back"
  | "track.here"
  | "push.end"
  | "run.start"
  | "run.end"
  | "run.recheck"
  | "run.anyway"
  | "run.longer"
  | "plan.on"
  | "plan.change"
  | "night.close"
  | "night.trim"
  | "darks.take"
  | "darks.anyway"
  | "darks.match"
  | "darks.remove"
  | "flats.take"
  | "flats.darks"
  | "flats.anyway"
  | "flats.back"
  | "flats.drop"
  | "flats.remove"
  | "set.stop"
  | "collimate.start"
  | "collimate.stop"
  | "camera.cool"
  | "camera.stay"
  | "optics.changed"
  | "finder.auto"
  | "mount.byhand"
  | "mount.moved"
  | "go.aim"
  | "frame.look"
  | "frame.move"
  | "frame.back"
  | "frame.middle"
  | "frame.hold"
  | "frame.spot"
  | "frame.longer"
  | "retry";

export interface Act {
  deed: Deed;
  label: string;
}

/** What one screen says and offers. */
export interface View {
  title: string;
  /** The rest of the screen already says it: the title is only for those who cannot see it. */
  quiet?: boolean;
  /** The short name beside a long one: M42. */
  tag?: string;
  line?: string;
  tone: "plain" | "busy" | "good" | "warn";
  main?: Act;
  /** The page does not recommend its main button, so it stays grey. */
  mild?: boolean;
  more: Act[];
}

export const camera = (f: Facts) => (f.session?.session_kind ?? f.setup?.kind) === "imaging";

export const step = (f: Facts, id: string): SetupStep | undefined => f.setup?.steps.find((s) => s.id === id);
const settled = (s: SetupStep | undefined) => s === undefined || s.state === "done" || s.state === "skipped";

/**
 * Somebody has said that the motors are not to be used tonight: the telescope is pushed by hand. The console forgets
 * that as soon as a mount answers.
 */
export const pushOnly = (f: Facts) => step(f, "first_solve")?.note === "Push-to only";

/** Whoever has not got there by then has gone to bed. In seconds. */
const PUSH_S = 3 * 3600;
/**
 * Somebody is on the way to the chosen target by hand, or there. The console sees no move in that, so it is this
 * phone that remembers. The target alone does not say it: the console keeps that over the night.
 */
export const pushing = (f: Facts) =>
  pushOnly(f) && f.toward != null && f.toward.id === f.session?.target?.id && Math.abs(f.now - f.toward.at) < PUSH_S;

/**
 * Where the last move leads, or has led. That is not always what is chosen: in the chat another target can be chosen
 * meanwhile without going there.
 */
export function goingTo(f: Facts): Named | null {
  const { goto: g, target, track } = f.session ?? {};
  const to = g?.target_id;
  if (to == null || to === target?.id) return target ?? null;
  return track?.target?.id === to ? track.target : { id: to };
}

/** What this page's own list has it under. To the console the Moon is only a place in the sky. */
export function knownAs(f: Facts, target: Named | null | undefined): string {
  const name = target != null ? exactly(target) : "";
  return isMoon(name, f.session?.site, f.now) ? MOON : name;
}
/** What it is called within a line: "M42", "the Moon", "05h 33m, −5° 03′". However it is framed, that is its name. */
export const called = (f: Facts, target: Named | null | undefined) => plainly(knownAs(f, target));
/** The same of what the telescope stands on, where a place without a name is only "this spot". */
export const calledHere = (f: Facts, target: Named | null | undefined) => underfoot(knownAs(f, target));

// ---------------------------------------------------------------- where the night is

const RUNNING_GOTO = new Set<GoToProgress["state"]>(["slewing", "solving", "correcting"]);

/** Put away at the end of a list. The console says that a moment before it says that the move there is over. */
const atRest = (f: Facts) => {
  const { ended } = f.plan ?? f.alone ?? {};
  // Without a word of when it was last told to move, it may be on its way again. Stop is there then.
  return ended?.rested === true && (f.session?.motion?.since ?? Infinity) <= ended.at;
};

export const moving = (f: Facts) => {
  const g = f.session?.goto;
  return g != null && RUNNING_GOTO.has(g.state) && !atRest(f);
};

/** The tube's place by the mount's own count, which moves smoothly; by the finder's stars without one. */
export function tube(f: Facts): { alt: number; az: number } | null {
  const counted = f.session?.mount?.counted;
  if (counted != null) return { alt: counted.alt_deg, az: counted.az_deg };
  const p = f.session?.pointing;
  return p?.alt_deg != null && p.az_deg != null ? { alt: p.alt_deg, az: p.az_deg } : null;
}

/** What is left of a move: degrees to turn, to the right if positive, and degrees to tilt, up if positive. */
export function toGo(f: Facts): { turn: number; tilt: number } | null {
  const to = f.session?.goto?.destination;
  const at = tube(f);
  return to == null || at == null ? null : { turn: leftOf(f.swing, turn(at.az, to.az_deg)), tilt: to.alt_deg - at.alt };
}

export const running = (f: Facts): ImagingRun | null => {
  const run = f.imaging?.run;
  return run != null && run.state !== "ended" ? run : null;
};

/** A night plan is at work: what the telescope does next is the plan's business until it ends. */
export const planning = (f: Facts): PlanView | null => (camera(f) && planActive(f.plan) ? f.plan! : null);

/** A run is waiting for someone to put its focus right. */
export const paused = (f: Facts) => running(f)?.state === "focus_pause";
/** It asks for that. Where the page knows the answer it doesn't. */
export const asking = (f: Facts) => paused(f) && f.goesOn?.why == null;

/** A set of darks or flats that is being taken. It has the camera to itself until it is done. */
export const atWork = (set: CalibrationSet | undefined): CalibrationSet | null =>
  set != null && ["offset", "frames", "search", "flat_darks"].includes(set.state) ? set : null;
export const taking = (f: Facts) => atWork(f.imaging?.calibration?.set);

/** The console is checking the main mirror on a star, and has the camera for that. */
export const collimating = (f: Facts) => f.imaging?.collimation?.state === "running";

/**
 * Something has the camera and is not done with it: a photograph, a list of them, darks or flats, the finder's screws, or
 * the collimation check.
 */
export const engaged = (f: Facts) =>
  running(f) != null || planning(f) != null || taking(f) != null || liningUp(f) != null || collimating(f);

/** When a set of darks or flats was begun, which is in its name: flat-20261224T010037Z. */
function begunAt({ id }: CalibrationSet): number {
  const [day, time] = /(\d{8})T(\d{6})Z/.exec(id)?.slice(1) ?? [];
  if (day == null || time == null) return 0;
  const [date, clock] = [day.replace(/(....)(..)(..)/, "$1-$2-$3"), time.replace(/(..)(..)(..)/, "$1:$2:$3")];
  return Date.parse(`${date}T${clock}Z`) / 1000;
}

/** What the console has made of a set. Before that, and once that is removed, there is none. */
export const madeOf = (f: Facts, set: CalibrationSet) =>
  f.imaging?.calibration?.masters.find((m) => m.id === set.id) ?? null;

/** The console names the last set until it is switched off. For an hour after its photos what became of it is news. */
export const lately = (f: Facts, set: CalibrationSet) =>
  f.now - (madeOf(f, set)?.made_at ?? begunAt(set) + (set.wanted * set.exposure_ms) / 1000) < 3600;

/** Flats are of no use until they have darks of their own, and those are not taken yet. */
export const uncovered = (f: Facts): CalibrationSet | null => {
  const set = f.imaging?.calibration?.set;
  return set?.state === "needs_darks" ? set : null;
};
/** Those of the last hour, that whoever has taken them is still about to cover the telescope for. */
export const halfDone = (f: Facts): CalibrationSet | null => {
  const set = uncovered(f);
  return set != null && lately(f, set) ? set : null;
};

/** The camera's last photo, if it is one of the sky. Darks, flats and the collimation check show nothing of that. */
export const lastPhoto = (f: Facts): ImagingFrame | undefined => {
  const frame = f.imaging?.frame;
  return ["dark", "flat", "collimation"].includes(frame?.purpose ?? "") ? undefined : frame;
};

/** Which focuser is being turned right now, if any. */
export function focusing(f: Facts, finderAid: boolean): "camera" | "finder" | null {
  const aid = f.imaging?.focus?.aid;
  if (aid != null && aid.state !== "ended" && !aid.check) return "camera";
  return finderAid ? "finder" : null;
}

/** The console has not matched the finder camera's stars for a while. */
export const lost = (f: Facts) =>
  (f.session?.field?.unsolved_s ?? 0) > 30 || (step(f, "first_solve")?.reason ?? "").startsWith("Solves failing");

/**
 * It has seen plenty of stars for a minute and more, and never matched any of them. They may be soft, and else its list
 * of stars is made for another lens: that is measured only by a match, so the console has nothing to say of it.
 */
export function strangers(f: Facts): string | null {
  const { field, node } = f.session ?? {};
  if (field == null || field.fov_deg != null || field.unsolved_s < 60 || (node?.stars ?? 0) < 10) return null;
  return count(node!.stars!, "star");
}

/** The console knows where the tube points well enough to send it somewhere. */
export const located = (f: Facts) => settled(step(f, "first_solve"));

/** How long a night's last news stays news: a photograph that ended at four is still there at breakfast. */
export const NIGHT_S = 12 * 3600;
const tonight = (f: Facts, at: number | undefined) => at != null && f.now - at < NIGHT_S;

/** What the console makes of the camera's focus, but for a check that a nebula's glow has misled: that changes nothing. */
function focusStep(f: Facts): SetupStep | undefined {
  const s = step(f, "imaging_focus");
  if (s?.state !== "not_done" || !/clearly_out/.test(s.reason ?? "") || !misled(f, f.imaging?.run)) return s;
  // Somebody may have focused since then, and have left it as wide.
  const aid = f.imaging?.focus?.aid;
  return aid?.check === false && aid.verdict === "clearly_out" ? s : { ...s, state: "done", reason: null };
}

/** Why the console has set the camera's focus aside, when it has. Its own words are for a log. */
function unfit(f: Facts): "changed" | "soft" | "stuck" | null {
  const s = focusStep(f);
  if (s?.state !== "not_done" || s.reason == null || s.reason === s.unavailable) return null;
  return /changed/.test(s.reason) ? "changed" : /clearly_out/.test(s.reason) ? "soft" : "stuck";
}

/** The sharpest the stars have been on any earlier night, while that still says something about this one. */
export const bestBefore = (f: Facts) => {
  const { earlier } = f.imaging?.focus?.record ?? {};
  return earlier == null || earlier.set_aside ? null : earlier;
};

/** The last focusing by hand, if it ended by itself tonight. */
function brokeOff(f: Facts) {
  const aid = f.imaging?.focus?.aid;
  const broken = aid?.ended_reason === "failed" || aid?.ended_reason === "no_region";
  return broken && !aid.check && tonight(f, aid.since) ? aid : null;
}

/**
 * This phone has seen the star at its best tonight, past it and back again, and has said so. With nothing to compare it
 * with the console can't tell: it goes by five photos at a time, and a quick hand is there and back in less. A
 * photograph's own check changes nothing about that, but whatever is measured by hand later has the last word.
 */
function seenSharp(f: Facts): boolean {
  if (f.sharp == null || !tonight(f, f.sharp)) return false;
  const aid = f.imaging?.focus?.aid;
  if (aid?.ended_reason === "done" && !aid.check) return aid.since === f.sharp && aid.verdict === "no_record";
  return f.sharp > (brokeOff(f)?.since ?? 0);
}

/**
 * The camera's focus is settled for tonight. The console counts an earlier night's as done, but the
 * camera has been out of the focuser since, or the tube has cooled. So every night begins with it,
 * until it is read, or passed over, or someone says it is still as it was, or photos have been taken.
 */
export const focused = (f: Facts) => {
  if (!camera(f)) return true;
  const s = focusStep(f);
  if (s === undefined || s.state === "skipped") return true;
  if (unfit(f) != null) return false;
  const focus = f.imaging?.focus;
  const aid = focus?.aid;
  // One that broke off leaves the focuser wherever it had been turned to, so only what came after it counts.
  const broke = brokeOff(f)?.since ?? 0;
  if (s.state === "done" && s.kept == null && broke === 0) return true;
  // Good, or as good as could be told: too few stars to judge by is no reason to ask again.
  const read =
    aid?.ended_reason === "done" &&
    (/good|soft/.test(aid.verdict ?? "") || (!aid.check && !/no_record|clearly_out/.test(aid.verdict ?? "")));
  return (
    (s.state === "done" && (focus?.record?.tonight?.at ?? 0) > broke) ||
    (read && tonight(f, aid.since)) ||
    seenSharp(f) ||
    (bestBefore(f) != null && (f.asItWas ?? 0) > broke && tonight(f, f.asItWas)) ||
    // Only the phone it was tapped on knows of that. Every other one knows of the photos.
    photographed(f, Math.max(broke, f.now - NIGHT_S))
  );
};

/**
 * The eyepiece needs lining up only if no earlier night's line-up is kept. The camera never
 * does: a run solves its own first photo and centres the target from that.
 */
export const linedUp = (f: Facts) => camera(f) || settled(step(f, "line_up"));

/**
 * The last move was cut short, by Stop or by itself, and nothing has taken its place. Following
 * that was asked for with the move stays armed after it fails, and holds nothing.
 */
export const broken = (f: Facts) => {
  const g = f.session?.goto;
  return g != null && (g.state === "failed" || g.state === "halted") && !holding(f);
};
/** It stands where that left it, and there is something to see from there all the same. */
export const halfway = (f: Facts) => broken(f) && f.session?.mount?.moving !== true;

/**
 * The telescope has gone to the Moon by counting the turns of its motors, and the finder could not check where that
 * was: beside so much light it hardly sees a star. It is there all the same, and nothing holds it.
 */
export const dazzled = (f: Facts) => {
  const { goto: g, target, pointing: p } = f.session ?? {};
  const blind = g?.state === "failed" && g.target_id === target?.id && /^no frame solved/.test(g.reason ?? "");
  if (!blind || holding(f) || knownAs(f, target) !== MOON) return false;
  // Pushed somewhere else since, the finder sees stars again, and they are those of another place.
  const sees = p != null && f.now - p.time < SEEN_S;
  return !sees || separation(p.ra_deg, p.dec_deg, target!.ra_deg, target!.dec_deg) < BESIDE_DEG;
};
/** What the finder has seen this long ago, in seconds, it still sees, and so many degrees from the Moon is not there. */
const [SEEN_S, BESIDE_DEG] = [10, 5];

/** The mount turns with the sky, so that what is in the picture stays where it is. */
export const holding = (f: Facts) => f.session?.track?.wanted === true && f.session.track.state !== "armed";

/**
 * The tube is on the move, other than turning with the sky: a move is under way, or one that was
 * stopped is still rolling to rest. This is when the button at the foot of the screen is Stop.
 */
export const stirring = (f: Facts) => {
  if (moving(f)) return true;
  const state = running(f)?.state;
  if (state === "slewing" || state === "centring") return true;
  // The chat can turn an axis by itself. The page's own arrows are done before anybody could reach for Stop.
  const { axis_move, motion, mount } = f.session ?? {};
  if (axis_move?.state === "moving" && motion?.by === "mcp") return true;
  return broken(f) && mount?.moving === true;
};

export const IN_CHAT = "Asked for in the chat.";
/** What goes on was asked for there, and whoever comes to look does not have to wonder at it. */
export function inTheChat(f: Facts): boolean {
  const run = running(f);
  if (run != null && run.by !== "plan") return run.by === "mcp";
  if (planning(f) != null) return f.plan!.by === "mcp";
  // The console goes on saying who asked for a move for as long as the target is followed.
  return run == null && moving(f) && f.session?.motion?.by === "mcp";
}
/** What the page says while something goes on, with who asked for it where there is nothing else to say. */
export const saidWho = (f: Facts, view: View): View =>
  // Whoever ends a night need not be the one who began it.
  view.tone === "busy" && view.line == null && view !== ENDING && inTheChat(f) ? { ...view, line: IN_CHAT } : view;

/** There is a sky over the telescope, or only a drawn one: all of it for practice, or with a mount that is real and moves. */
export const drawn = (f: Facts): string | null =>
  f.session?.mount_sky != null ? "Drawn sky, real mount" : f.setup?.simulated ? "Drawn sky, for practice" : null;

/** The telescope is where the chosen target is, or was until it was stopped. */
export const arrived = (f: Facts) => {
  const { goto: g, target, track } = f.session ?? {};
  // At an eyepiece there is something to look at wherever it is held, chosen or not.
  if (!camera(f) && track?.wanted) return true;
  if (target == null) return false;
  // Held on a bare patch of sky, for a steady star to focus on, it is at no target.
  if (track?.wanted) return track.target?.id !== "here";
  if (outdated(f) && target.id === f.imaging?.run?.target.id) return false;
  return g?.state === "done" && g.target_id === target.id;
};

/** The bright nebula that the telescope stands beside, for the camera to be focused: M42. */
const besideOf = (f: Facts): string | null => (arrived(f) ? besideWhich(f.session?.target) : null);
/** It is there, or on its way. Nobody wants a photograph of that place. */
export const aside = (f: Facts) =>
  besideWhich(f.session?.target) != null && (moving(f) || broken(f) || besideOf(f) != null);

/** It is on one, and the glow is in the way of the focus. What is being photographed is not left for that. */
const inGlow = (f: Facts) => {
  const at = held(f);
  return at != null && running(f) == null && arrived(f) && besideWhich(at) == null && glows(wholeOf(f, exactly(at)));
};

/** The last photograph was one of a night's list, and there is another list since. */
const outdated = (f: Facts) => f.imaging?.run?.by === "plan" && f.plan?.state === "ready";

/** An order this soon after the end still belongs to it, in seconds: that the target is to be followed as before. */
const AT_ITS_END_S = 20;

/**
 * On a camera night: the telescope was sent to a target after that moment, and has come to stand on it. The camera can look
 * at it then. A bare spot that is only held, for a steady star to focus on, says nothing of what somebody wants to see.
 */
const cameTo = (f: Facts, after: number) =>
  camera(f) &&
  holding(f) &&
  f.session?.track?.target?.id !== "here" &&
  (f.session?.motion?.since ?? 0) > after + AT_ITS_END_S &&
  running(f) == null;

/** A photograph has ended and nobody has gone anywhere else since, or made another list than the one it was on. */
export const justEnded = (f: Facts) => {
  const run = f.imaging?.run;
  const target = f.session?.target;
  if (run?.state !== "ended" || run.ended == null || f.now - run.ended.at > NIGHT_S) return false;
  return !outdated(f) && (target == null || target.id === run.target.id) && !cameTo(f, run.ended.at);
};

/** The telescope is at something of its own: a move, a photograph, a list of them, or what became of one. */
export const underWay = (f: Facts) =>
  running(f) != null ||
  planning(f) != null ||
  moving(f) ||
  f.session?.track?.wanted === true ||
  justEnded(f) ||
  planOver(f) != null;

/**
 * What was being photographed when the telescope's computer went down, while that is news. The console only has
 * the name of the folder: runs/2026-01-16T02-48-35Z-NGC-281.
 */
export function cutOff(f: Facts): string | null {
  const said = camera(f) && f.imaging?.run == null ? /[\dT-]+Z-(.+)$/.exec(f.imaging?.unfinished_run ?? "") : null;
  if (said == null) return null;
  if (f.now - startOf(said[0]) >= NIGHT_S) return null;
  // The folder has the name's letters and figures, and a hyphen for anything else. Whether it is a panel of a mosaic
  // the list says that it was on: a target that somebody has framed lies beside itself as well.
  const its = f.plan?.items.find((i) => i.name.replace(/[^a-z\d]/gi, "-") === said[1]);
  const name = underfoot(said[1]!.replaceAll("-", " "));
  return its?.panel != null ? `One panel of ${wholeOf(f, its.name)}` : name;
}

/** The same for as long as it is news: until something else is chosen, or the telescope stands on it again. */
export function cutNews(f: Facts): string | null {
  const [name, { target }] = [cutOff(f), f.session ?? {}];
  const chosen = target != null ? underfoot(exactly(target)) : null;
  const its = chosen == null || name === chosen || name === `One panel of ${chosen}`;
  return its && !cameTo(f, 0) ? name : null;
}

/** How a photograph has ended, or a night of several, is still the news. */
const isNews = (f: Facts) => camera(f) && (justEnded(f) || planOver(f) != null || cutNews(f) != null);
/** There is one to look at: it goes on, or how it has ended is still the news. */
export const photographOn = (f: Facts) => running(f) != null || planning(f) != null || isNews(f);

/** What is true right now, before anyone taps anything. */
export function stageNow(f: Facts, finderAid = false): Stage {
  if (f.setup == null || f.session == null || !f.online) return "start";
  // A run that wants its focus put right opens the focus aid itself, so that is the screen to show.
  if (running(f)) return asking(f) && !f.carriedOn && focusing(f, false) ? "focus" : "shoot";
  if (planning(f)) return "shoot";
  if (camera(f) && collimating(f)) return "collimate";
  if (moving(f)) return "move";
  if (focusing(f, finderAid)) return "focus";
  if (camera(f) && (taking(f) != null || toCover(f))) return "darks";
  return nightNow(f);
}

/** The next thing to do is to cover the telescope for the flats, unless a photograph or a night has ended since then. */
function toCover(f: Facts): boolean {
  const set = halfDone(f);
  const ended = Math.max(planOver(f)?.ended?.at ?? 0, justEnded(f) ? f.imaging!.run!.ended!.at : 0);
  return set != null && begunAt(set) > ended;
}

/** Where a look at the night leads while darks or flats have the page to themselves, or null for where it has got to. */
export const nightBeside = (f: Facts, finderAid = false): Stage | null =>
  stageNow(f, finderAid) === "darks" ? nightNow(f) : null;

/** Where the night has got to, also while darks or flats are taken: they have nothing to do with it. */
function nightNow(f: Facts): Stage {
  if (f.setup == null || f.session == null) return "start";
  if (f.setup.needs_kind || f.session.site == null) return "start";
  // What has happened comes before what was left undone: a night can be begun by hand, or from a chat. It also
  // comes before a part that has gone quiet: what became of the photograph is the first thing to say.
  if (isNews(f)) return "shoot";
  if (!camera(f) && dazzled(f)) return "look";
  if (broken(f) || pushing(f)) return "move";
  if (!camera(f) && arrived(f)) return "look";
  if (!gearUp(f)) return "start";
  // Beside a bright nebula there is nothing to do but to focus, and to go back.
  if (!focused(f) || besideOf(f) != null) return "focus";
  if (!located(f) || !linedUp(f)) return "align";
  return arrived(f) ? "aim" : "choose";
}

// ---------------------------------------------------------------- the road

export interface Stop {
  id: "start" | "focus" | "align" | "choose" | "finish" | "darks";
  label: string;
  /** Where a tap on it leads, or null for wherever the night has got to. */
  to: Stage | null;
  state: "done" | "here" | "ahead";
  /** There is nothing behind it yet. */
  idle?: boolean;
}

const PLACE: Record<Stage, Stop["id"]> = {
  start: "start",
  focus: "focus",
  align: "align",
  choose: "choose",
  mosaic: "choose",
  add: "choose",
  night: "choose",
  move: "finish",
  look: "finish",
  aim: "finish",
  shoot: "finish",
  darks: "darks",
  collimate: "start",
};

/**
 * The stops of a night and which are behind. Lining up, an eyepiece night's focus, and darks and flats are on
 * the road only when they are needed or someone has gone there: most nights nobody has to know
 * they exist.
 */
export function road(f: Facts, at: Stage): Stop[] {
  const here = PLACE[at];
  const ready = gearUp(f);
  const aligned = located(f) && linedUp(f);
  const beside = nightBeside(f);
  const end = beside ?? stageNow(f);
  // The camera can look at the sky wherever the telescope stands. What the telescope is at by itself comes first, and so
  // does a photograph that has ended while darks are taken. At an eyepiece there is something to look at as soon as the
  // telescope knows where it points, also on a phone that has only just been taken up.
  const own = running(f) != null || planning(f) != null || moving(f);
  const looks = camera(f)
    ? !own && !aside(f) && beside !== "shoot"
    : beside == null && (halfway(f) || !(PLACE[end] === "finish" && underWay(f)));
  const look = !looks ? beside : camera(f) ? "aim" : "look";
  const stops: (Omit<Stop, "state"> & { done: boolean; hidden?: boolean })[] = [
    { id: "start", to: "start", label: "Start", done: ready },
    { id: "focus", to: "focus", label: "Focus", done: focused(f) && ready, hidden: !camera(f) },
    {
      id: "align",
      to: "align",
      label: "Align",
      done: aligned,
      // While nothing has been seen yet it may still turn out not to be needed. Darks need nothing lined up.
      hidden: aligned || !focused(f) || (!located(f) && (camera(f) ? !ready : !lost(f))) || here === "darks",
    },
    {
      id: "choose",
      to: "choose",
      label: "Choose",
      done: f.session?.target != null && here === "finish",
      // What is up can't be told before anybody knows where that is.
      ...(here !== "choose" && f.session != null && f.session.site == null && { idle: true }),
    },
    {
      id: "finish",
      // Whoever waits for darks to be done can look at the photograph meanwhile.
      to: look,
      label: camera(f) ? "Shoot" : "Look",
      done: false,
      ...(here !== "finish" && PLACE[end] !== "finish" && !(looks && located(f)) && { idle: true }),
    },
    { id: "darks", to: "darks", label: "Darks", done: false, hidden: true },
  ];
  return stops
    .filter((stop) => !stop.hidden || stop.id === here)
    .map(({ done, hidden: _, ...stop }) => ({ ...stop, state: stop.id === here ? "here" : done ? "done" : "ahead" }));
}

// ---------------------------------------------------------------- start

export function startView(f: Facts, readable: boolean): View {
  if (!readable)
    return {
      title: "Can't reach the telescope",
      line: "Trying again. Check that its computer has power and that you're on the same Wi-Fi.",
      tone: "warn",
      more: [],
    };
  if (f.setup == null || f.session == null) return { title: "Starting up", tone: "busy", more: [] };
  if (f.setup.needs_kind)
    return { title: "What's in the focuser?", line: "You can change this any time.", tone: "plain", more: [] };
  if (homeless(f))
    return { title: "Where is the telescope's computer?", line: "You enter this only once.", tone: "plain", more: [] };
  if (f.session.site == null)
    return {
      title: "Where are you observing from?",
      line: "The telescope needs this to know what is in your sky. You enter it only once.",
      tone: "plain",
      more: [],
    };
  const parts = gear(f);
  const next = goesOn(f) ?? after(f);
  // Nobody has to wait for the mount to focus a camera.
  const needed = NEEDS[next.deed] ?? [];
  const held = parts.some((p) => (p.state === "down" || p.state === "waiting") && needed.includes(p.key));
  const main = held ? undefined : next;
  const asBefore = main?.deed === "focus.start" && bestBefore(f) != null && unfit(f) == null;
  // Without a mount an eyepiece has no other way on.
  const more = asBefore ? [past(f, AS_BEFORE)] : camera(f) ? [] : byHandTonight(f);
  const down = parts.filter((p) => p.state === "down");
  if (down.length > 0) {
    const first = down[0]!;
    const others = down.length - 1;
    const also = others > 0 ? ` ${count(others, "other part")} ${others === 1 ? "is" : "are"} missing too.` : "";
    return {
      title: first.title ?? `${first.name}: ${first.words}`,
      line: `${first.help ?? ""}${also}`,
      tone: "warn",
      main,
      more,
    };
  }
  if (!gearUp(f) || held) return { title: "Starting up", quiet: true, tone: "busy", main, more };
  return { title: "Everything's up", quiet: true, tone: "good", main, more };
}

/** The parts each next step cannot do without. */
const NEEDS: Partial<Record<Deed, string[]>> = {
  "focus.start": ["scope_node", "imaging_camera"],
  "go.align": ["scope_node", "finder_camera"],
  "go.choose": ["scope_node", "mount"],
};

/** The first thing left to do once the gear is up. */
export function after(f: Facts): Act {
  if (focused(f) && resuming(f)) return { deed: "plan.on", label: CARRY_ON };
  if (!focused(f)) return { deed: "focus.start", label: "Focus the camera" };
  if (!located(f)) return { deed: "go.align", label: "Find where it points" };
  if (!linedUp(f)) return { deed: "go.align", label: "Line up the eyepiece" };
  return { deed: "go.choose", label: "Choose a target" };
}

/**
 * A night's list was held up to focus the camera first, and goes on after that. Not once something else has been
 * photographed instead: whoever has begun that stays with it.
 */
export const resuming = ({ resume, plan, imaging, now }: Facts) =>
  resume != null &&
  plan?.state === "ended" &&
  plan.ended?.at === resume &&
  unfinished(plan, now) &&
  somethingLeft(plan, now) &&
  Math.max(imaging?.run?.started_at ?? 0, imaging?.stack?.started_at ?? 0) <= resume;
export const CARRY_ON = "Carry on with the night";

// ---------------------------------------------------------------- focus

export const px = (v: number) => `${v < 99.95 ? v.toFixed(1) : Math.round(v)} px`;

/**
 * Focusing the camera. `rings` are the widths this phone has read while the star was still too
 * far out for the console. Inside a run's focus pause the same words end in carrying the run on.
 */
export function focusView(f: Facts, rings: number[] = []): View {
  const view = turning(f, rings);
  const run = paused(f) ? running(f) : null;
  const aid = f.imaging?.focus?.aid;
  if (run == null && view.main?.deed === "focus.finish" && resuming(f))
    return { ...view, main: { ...view.main, label: CARRY_ON } };
  if (run == null || aid == null || aid.state === "ended") return view;
  const { record } = f.imaging!.focus!;
  const name = runName(f, run);
  const target = subject(f, run);
  // With nothing on record to check against, or in a nebula's glow, checking again would only ask the same thing again.
  const glow = misled(f, run);
  const blind = glow || run.focus?.verdict === "no_record" || (record?.tonight == null && record?.earlier == null);
  const anyway: Act = { deed: "run.anyway", label: "Photograph anyway" };
  const carryOn: Act = !blind
    ? { deed: "run.recheck", label: "Check, then photograph" }
    : glow && view.tone !== "good"
      ? anyway
      : { ...anyway, label: `Photograph ${name}` };
  const more: Act[] = [
    ...view.more.filter((a) => a.deed === "focus.another"),
    ...(blind ? [] : [anyway]),
    { ...calledOff(run), ...(run.by !== "plan" && { label: `Cancel ${name}` }) },
  ];
  const why = asks(f, run, target, (width) => wide(f, width));
  const wait = waits(run, target, f.now);
  if (aid.stage !== "fine" || aid.star == null)
    return {
      ...view,
      title: why.title,
      // One that is only a little too wide is found at once. Where it isn't, there is more to say than why it stopped.
      line: view.tone === "warn" || rings.length > 1 ? join(view.line, wait) : why.line,
      tone: "warn",
      main: blind ? carryOn : undefined,
      more,
    };
  if (view.tone === "warn" || view.tone === "good") return { ...view, main: carryOn, more };
  // Until the focuser has been turned, why the photograph stopped is what whoever looks up wants to know.
  if (heading(widthsOf(aid.star, f.widths)).way == null) return { ...view, ...why, tone: "warn", main: carryOn, more };
  // From then on it is one line long: a second one would move the buttons under someone's hand.
  const soon = run.by === "plan" || run.alone != null || (run.pause_ends_at ?? Infinity) - f.now < 300;
  return { ...view, line: soon ? (wait ?? view.line) : view.line, main: carryOn, more };
}

/** A width the console keeps, in the sensor's pixels, where it knows how many of its own go into one. */
export function inPixels(f: Facts, value: number): number | null {
  const { unit, arcsec_per_px } = f.imaging?.focus ?? {};
  return unit === "px" ? value : arcsec_per_px != null ? value / arcsec_per_px : null;
}

/** A star's width in the sensor's pixels, as on the screen where it is turned, whatever the console keeps it in. */
function wide(f: Facts, value: number): string {
  const { unit, arcsec_per_px } = f.imaging?.focus ?? {};
  if (unit !== "arcsec") return `${value.toFixed(1)} px`;
  return arcsec_per_px != null ? `${(value / arcsec_per_px).toFixed(1)} px` : `${value.toFixed(1)}″`;
}

/** The way past focusing. With an earlier night's on record the console takes no skip: it counts that one. */
const past = (f: Facts, label: string): Act => ({
  deed: bestBefore(f) != null && unfit(f) == null ? "focus.keep" : "focus.skip",
  label,
});
const AS_BEFORE = "Use last time's focus";
/** The way out of the glow. */
const besideIt = (f: Facts): Act[] => (inGlow(f) ? [{ deed: "focus.beside", label: "Focus beside it" }] : []);

/** How the camera's focus stands while nobody is turning it. */
function standing(f: Facts): View {
  const focus = f.imaging?.focus;
  const s = focusStep(f);
  const now = focus?.record?.tonight;
  const before = bestBefore(f);
  const why = unfit(f);
  const start: Act = { deed: "focus.start", label: "Start focusing" };
  const again: Act = { ...start, label: "Focus again" };
  // A run's own check is the run's business, and last night's focusing is history.
  const aid = focus?.aid;
  const last = aid != null && !aid.check && tonight(f, aid.since) ? aid : null;
  const best = (b: { value: number; at: number }) => `Your best is ${wide(f, b.value)}, ${onNight(b.at, f.now)}.`;

  const broke = brokeOff(f);
  if (broke != null) {
    const cause = broke.error ?? "The camera did not answer";
    return {
      title: "Focusing stopped",
      // The reason is of the moment it stopped, and that one may be over.
      line:
        /scope node is not connected/.test(cause) && gearUp(f)
          ? "The telescope's computer dropped out for a moment. It's back now."
          : (unheard(f, cause) ?? sentence(cause)),
      tone: "warn",
      main: { ...start, label: "Try again" },
      more: [past(f, "Skip")],
    };
  }
  if (why === "stuck")
    return {
      title: "The camera's settings are stuck",
      line: "The last focusing couldn't put them back as they were. Focusing again tries once more.",
      tone: "warn",
      main: again,
      more: [],
    };

  const read = last?.ended_reason === "done" ? last : null;
  // The record keeps only the smallest of the night, and nothing of one that never came to rest. So what was just
  // read is the reading's own to say.
  const width = read != null ? read.median?.value : now?.value;
  if (read != null && width == null)
    return read.verdict === "clearly_out"
      ? {
          title: "Still a long way out",
          line: "The stars are too wide to measure. Keep turning.",
          tone: "warn",
          main: again,
          more: [past(f, "Use it anyway"), ...besideIt(f)],
        }
      : {
          title: "Too few stars to put on record",
          line: "If yours got as small as it would go, carry on. Or point at more stars and focus again.",
          tone: "plain",
          main: next(f),
          more: [again, ...besideIt(f)],
        };
  // Other nights were with the optics as they were then.
  const changed: Act = { deed: "optics.changed", label: "I changed the optics" };
  if (width != null) {
    const across = `${wide(f, width)} across`;
    if (last?.ended_reason === "stopped" && now != null)
      return {
        title: "Focusing stopped early",
        line: `Stars were ${wide(f, now.value)} across earlier tonight. If the focuser has moved since, focus again.`,
        tone: "plain",
        main: again,
        more: [next(f)],
      };
    // Against tonight's own best where that was better, or else the best there has been.
    const rival = now != null && now.value < width * 0.995 ? now : before;
    const beside = rival != null ? best(rival).replace(" px", "") : undefined;
    const optics = rival != null && rival === before ? [changed] : [];
    // Stars that look wide on a bright nebula do so for its glow, sooner than for anything that was changed.
    const wider = inGlow(f) ? besideIt(f) : optics;
    const [out, soft] = [read?.verdict === "clearly_out" || why === "soft", read?.verdict === "slightly_soft"];
    if (out && s?.state !== "skipped")
      return {
        title: "Softer than before",
        // On such a night it is no use to turn it again and again.
        line: join(`${across}.`, beside, !inGlow(f) && "Restless air or a warm mirror does that too."),
        tone: "warn",
        main: again,
        more: [{ deed: "focus.skip", label: "Use it anyway" }, ...wider],
      };
    // Nothing to compare with, and the star never grew again: only the person who turned it can say.
    if (s?.state === "not_done" && !/good|soft/.test(read?.verdict ?? "") && !seenSharp(f))
      return {
        title: `Stars are ${across}`,
        line: join(
          beside ?? "There's no earlier night to compare with.",
          "Were they still shrinking? Go a little further.",
        ),
        tone: "plain",
        main: { deed: "focus.skip", label: "Sharp enough" },
        more: [again, ...wider],
      };
    return {
      title: soft ? "A little softer than before" : "In focus",
      line:
        rival == null
          ? `${across}.`
          : width < rival.value * 0.995
            ? `${across}, your best yet.`
            : join(`${across}.`, beside),
      tone: "good",
      main: next(f),
      more: [again, ...(soft ? wider : optics)],
    };
  }

  if (why === "soft")
    return {
      title: "The focus has slipped",
      line: join("The last check found the stars wider than before.", before != null ? best(before) : undefined),
      tone: "warn",
      main: again,
      more: [
        { deed: "focus.skip", label: "Use it anyway" },
        ...(inGlow(f) ? besideIt(f) : before != null ? [changed] : []),
      ],
    };
  if (s?.state === "skipped")
    return {
      title: "Focus skipped",
      line: "It asks once more before it photographs.",
      tone: "plain",
      main: next(f),
      more: [{ ...start, label: "Focus the camera" }],
    };
  if (focused(f))
    return before != null
      ? {
          title: "Using last time's focus",
          line: join("The first photo of each target is checked.", best(before)),
          tone: "good",
          main: next(f),
          more: [again],
        }
      : {
          title: "Not measured tonight",
          line: "It went on with the focus as it was. Measure it whenever you like.",
          tone: "plain",
          main: next(f),
          more: [{ ...start, label: "Focus the camera" }],
        };
  return {
    title: "Focus the camera",
    quiet: true,
    line: join(
      why === "changed" ? "The camera or its spacers have changed." : undefined,
      "Any patch of stars, away from a bright nebula.",
      before != null ? best(before) : undefined,
    ),
    tone: "plain",
    main: start,
    more: [past(f, before != null ? AS_BEFORE : "Skip"), ...besideIt(f)],
  };
}

/** A name for the star that is being focused on: each one picked is another. */
export const starOf = (aid: { since: number; star: { picks: number } }) => `${aid.since} ${aid.star.picks}`;

/** What each of the console's reasons for not following the sky yet is called here, by what is in it (103). */
const WAITS: [RegExp, string][] = [
  [/live solve|no sync/, "the finder can't see the stars."],
  [/already moving/, "the mount is still moving."],
  [/below the/, "it points too low."],
  [/Sun/, "the Sun is up, or too close."],
  [/power-cycled/, "the mount lost power and has to find its place."],
];

/**
 * Why the star drifts off, or null where Track holds it or the console says that it follows. `today` is said where the
 * console says nothing of following, and of a telescope that is only pushed.
 */
function drifts(f: Facts, { follow }: ImagingFocusAid, today: string): string | null {
  if (holding(f)) return null;
  if (follow == null || pushOnly(f)) return today;
  if (follow.state === "following") return null;
  if (follow.state === "off") return "The star will drift off: the telescope was stopped.";
  const why = WAITS.find(([has]) => has.test(follow.reason ?? ""))?.[1] ?? "the mount isn't ready.";
  return `Not following the sky yet: ${why}`;
}

function turning(f: Facts, rings: number[]): View {
  const focus = f.imaging?.focus;
  const aid = focus?.aid;
  // A photograph's own check looks the same to the console. Nobody turns anything for it, and stopped it ends the
  // photograph, and with that a whole night's list.
  const live = aid != null && aid.state !== "ended" && !aid.check;
  if (!live) return standing(f);
  const look = lastLook(f);
  if (look != null) return lastLookView(look, aid.exposure_ms, f.now);
  if (aid.stage !== "fine" || aid.star == null) {
    const more: Act[] = [{ deed: "focus.stop", label: "Stop focusing" }, ...besideIt(f)];
    const nothing = nothingYet(f, aid);
    if (nothing != null) return { ...nothing, more };
    // A ring that size hardly minds the air.
    const { way: going, ago } = heading(rings, 0.025);
    if (going === "smaller" && ago < 5)
      return {
        title: "Keep going",
        line: "Getting smaller, still a long way out.",
        tone: "plain",
        more,
      };
    if (going === "bigger" && ago < 2)
      return {
        title: "Turn the other way",
        line: "It's getting bigger. The ring should shrink to a dot.",
        tone: "plain",
        more,
      };
    return {
      title: "Make the ring smaller",
      line: `${slow(f, aid) ?? "Turn the focuser slowly."} If it grows, turn the other way.`,
      tone: "plain",
      more,
    };
  }
  const star = aid.star;
  const [widths, shown] = [widthsOf(star, f.widths), shownOf(star, f.widths)];
  const best = narrowest(star, shown);
  const more: Act[] = [{ deed: "focus.another", label: "Another star" }];
  // After a Stop only whoever asks for it has the telescope move again (103).
  if (aid.follow?.state === "off" && !holding(f) && !pushOnly(f))
    more.push({ deed: "track.here", label: "Follow the sky" });
  const done: Act = { deed: "focus.finish", label: "Done" };
  // What is worth knowing until the star itself says which way to turn.
  const aside = drifts(f, aid, "The star will drift off: the mount isn't following.") ?? slow(f, aid);
  // Whatever a reading brings, the buttons stay where they are: someone's eyes are on the focuser.
  // One photo without it says nothing yet: a gust or a passing cloud does that.
  if (star.lost > 1)
    return {
      title: "Star lost",
      line: drifts(f, aid, "It drifted off: the mount isn't following.") ?? "Hold still, or pick another.",
      tone: "warn",
      main: done,
      more,
    };
  if (star.px == null || star.held < 3)
    return { title: "Hold still", line: aside ?? "Measuring the star.", tone: "busy", main: done, more };
  if (f.two === starOf({ since: aid.since, star }))
    return {
      title: "More than one star",
      line: "They're measured as one. Pick another star.",
      tone: "warn",
      main: done,
      more,
    };
  // A star grows brighter as it comes into focus, and too bright it looks wider than it is. It is still smallest
  // where the focus is best, so whoever is turning is led on all the same.
  const say = (title: string, line: string): View => ({
    title,
    line: star.saturated ? "Too bright to measure well. Pick another star." : line,
    tone: "plain",
    main: done,
    more,
  });
  const { came, past, home, again } = course(shown, widths, best ?? star.px);
  const { way: going, ago } = heading(widths);
  // Smaller than it has ever been, and still on its way: the best is yet to come.
  const deeper = going === "smaller" && ago < 1 && shown.at(-1)! < 0.96 * (narrowest({}, shown.slice(0, -5)) ?? 0);
  if (!deeper && (home || (star.found && !past))) {
    // A quick hand can go past the best without a photo of it. The air alone does not make that much of a difference.
    const kept = focus?.record?.tonight?.value;
    const before = kept != null ? inPixels(f, kept) : null;
    const line =
      best == null
        ? "Lock the focuser."
        : before != null && before < best / 1.15
          ? `${px(best)}, but ${px(before)} earlier tonight. Once more?`
          : `As sharp as it gets, ${px(best)}. Lock the focuser.`;
    return { ...say("In focus", line), line, tone: "good" };
  }
  if (again) return say("Turn back again", `Past ${px(best ?? star.px)} once more. A little slower.`);
  // Not which way to turn, but where to: that stays true while they are on their way back.
  if (past) return say(`Back to ${px(best ?? star.px)}`, "You've gone past the sharpest point.");
  if (going === "smaller" && ago < 2) return say("Keep going", "Getting smaller. Turn until it starts to grow again.");
  // Holding still to read the number is not a new start: the way it was going still counts.
  if (came || (going === "smaller" && ago < 7)) return say("Keep going", "Slowly, until it starts to grow again.");
  const was = best != null && (shown.at(-1) ?? 0) > best * 1.1 ? ` The best was ${px(best)}.` : "";
  if (going === "bigger" && ago < 2) return say("Turn the other way", `It's getting bigger.${was}`);
  return say(
    "Turn the focuser slowly",
    was ? `Smaller is sharper.${was}` : (aside ?? "Either way. Smaller is sharper."),
  );
}

/** The finder camera's own focuser: only needed when it cannot match its stars. */
export function finderFocusView(
  f: Facts,
  aid: {
    state: string;
    median?: { value: number };
    history?: Widths;
    best?: number;
    trend?: string;
    readings?: number;
    cadence_ms?: number;
    last?: { detected: number };
    found: boolean;
  } | null,
): View {
  const done: Act = { deed: "finder.finish", label: "Done" };
  const stopIt: Act = { deed: "finder.finish", label: "Stop focusing" };
  if (aid == null || aid.state === "ended")
    return {
      title: "Focus the finder camera",
      line: lost(f) ? "It can't match the stars. They may be soft." : "Only needed if it can't match the stars.",
      tone: "plain",
      main: { deed: "finder.start", label: "Start focusing" },
      more: [],
    };
  const turned = f.finderTurned ?? UNTURNED;
  // What the console says of it goes by the last few frames, and is forgotten when the exposure is set afresh. Before
  // it has a best, all there is to say of a star that was in the pictures is that it came in.
  const so =
    turned.best < Infinity
      ? turned.so
      : turned.so != null
        ? "smaller"
        : aid.found
          ? "there"
          : { better: "smaller", worse: "bigger" }[aid.trend ?? ""];
  if (so === "there")
    return { title: "In focus", line: "Lock the finder's focuser.", tone: "good", main: done, more: [] };
  if (f.relit != null)
    return {
      title: "Hold still",
      tone: "busy",
      ...(f.relit === "shorter"
        ? { line: "The stars are sharp and bright now, so it sets a shorter exposure.", main: done, more: [] }
        : { line: "Too little shows here, so it tries a longer exposure.", more: [stopIt] }),
    };
  const width = widthNow(turned, aid);
  // Once that is over, the next picture says how wide they are where the console can't.
  if (width == null && (settling(f, aid) || (turned.picture == null && matches(f, aid, 8))))
    return { title: "Hold still", line: "Measuring the stars.", tone: "busy", main: done, more: [] };
  if (width == null) return farOut(f, matches(f, aid) ? done : null, stopIt);
  const least = px(bestOf(turned, aid, width));
  const say = (title: string, line: string): View => ({ title, line, tone: "plain", main: done, more: [] });
  if (so === "again") return say("Turn back again", `Past ${least} once more. A little slower.`);
  if (so === "past") return say(`Back to ${least}`, "You've gone past the sharpest point.");
  if (so === "back") return say("Keep going", `Slowly, back to ${least}.`);
  if (so === "smaller") return say("Keep going", `Getting smaller. Best so far ${least}.`);
  if (so === "came") return say("Keep going", "Slowly, until it starts to grow again.");
  if (so === "bigger" || so === "away") return say("Turn the other way", `It's getting bigger. Best so far ${least}.`);
  return say("Turn the finder's focuser slowly", `Best so far ${least}.`);
}

/** The finder's stars are too soft for the console to measure, or too few. The pictures still say which way is better. */
function farOut(f: Facts, fits: Act | null, stopIt: Act): View {
  const { soft, light, own, picture, counts } = f.finderTurned ?? UNTURNED;
  const width = softest(soft);
  const { way: going, ago } = between(soft, light);
  const say = (title: string, line: string, tone: View["tone"] = "plain"): View => ({
    title,
    line,
    tone,
    // As soon as it matches the stars the finder does its work.
    ...(fits != null ? { main: fits, more: [] } : { more: [stopIt] }),
  });
  if (picture == null) return say("Finding a star", "Looking at the finder camera's picture.", "busy");
  if (width == null) {
    if (fits) return say("Sharp enough", "It can match the stars, but there are too few here to measure.", "good");
    const before = soft.filter((v) => v != null).at(-1);
    // One that was small and getting smaller has not gone: it is sharp now. But where the console has measured it, it
    // would do so still.
    const small = going === "smaller" && before != null && before < SMALL;
    if (own === 0 && going !== "bigger" && (small || Math.max(...counts) > 2))
      return say("Point at more stars", "They are nearly sharp here, but too few to measure.");
    if (own > 0 || before != null)
      return say("Star lost", "Turn back a little, or point at a bright star again.", "warn");
    return say("Point at a bright star", "Then turn the finder's focuser until a pale spot shows here.");
  }
  if (going === "smaller" && ago < 3)
    return say(
      "Keep going",
      fits
        ? "It can match the stars now. Smaller is better still."
        : width > 30
          ? "Getting smaller, still a long way out."
          : "Getting smaller. Not far now.",
    );
  if (going === "bigger" && ago < 2)
    return say("Turn the other way", "It's getting bigger. The star should shrink to a dot.");
  return say("Make the star smaller", "Turn the finder's focuser a little, then wait for the next picture.");
}

/** The way back to what is photographed meanwhile, for whoever only wanted to look at another step. */
function goesOn(f: Facts): Act | null {
  const run = running(f);
  if (run == null && planning(f) == null) return null;
  return { deed: "go.shoot", label: `Back to ${run != null ? subject(f, run) : "the night"}` };
}

/** What comes after the focus. Where the telescope went aside for it, that is the way back. */
export function next(f: Facts): Act {
  const meanwhile = goesOn(f);
  if (meanwhile != null) return meanwhile;
  const [a, beside] = [after(f), besideOf(f)];
  // A list that goes on finds its own way.
  if (beside != null && a.deed !== "plan.on") return { deed: "focus.back", label: `Back to ${beside}` };
  return a.deed === "focus.start" ? { deed: "go.choose", label: "Choose a target" } : a;
}

// ---------------------------------------------------------------- align

export function alignView(f: Facts): View {
  const first = step(f, "first_solve");
  if (!located(f)) {
    const all = silence(f);
    if (all != null) return { title: all.title, line: all.help, tone: "warn", more: [] };
    if (f.session?.mount != null && !f.session.mount.connected && first?.note !== "Push-to only")
      return { title: "Mount not answering", line: helpWith(f, "mount"), tone: "warn", more: [] };
    if (lost(f))
      return {
        title: "No match with the stars yet",
        line:
          strangers(f) != null
            ? `It sees ${strangers(f)}, and keeps trying. If they are soft, focus the finder. If they are sharp dots, its list of stars may be for another lens.`
            : "It keeps trying. Check the finder's cap, and for a tree or cloud in the way. If the stars here are soft, or there are none, focus the finder.",
        tone: "warn",
        more: [{ deed: "finder.start", label: "Focus the finder" }],
      };
    return {
      title: "Finding where it points",
      line: "Hands off the tube for a few seconds.",
      tone: "busy",
      more: [],
    };
  }
  const sharper: Act[] = swing(f);
  if (!linedUp(f)) {
    const reason = step(f, "line_up")?.reason;
    return {
      title: "Line up the eyepiece",
      line: reason?.startsWith("The finder camera's scale changed")
        ? "The finder has changed since last time. Centre a bright star in the eyepiece, then tap that star here."
        : "Centre a bright star in the eyepiece, then tap that same star here.",
      tone: "plain",
      more: [{ deed: "align.skip", label: "Skip" }, ...sharper],
    };
  }
  const { kept, state } = step(f, "line_up") ?? {};
  if (!camera(f) && state === "skipped")
    return {
      title: "Not lined up",
      line: "The arrows bring each target to the middle. Or centre a bright star in the eyepiece, then tap it here.",
      tone: "plain",
      main: next(f),
      more: sharper,
    };
  return {
    title: camera(f) ? "No line-up needed" : "Lined up",
    line: camera(f)
      ? "The first photo of each target shows where the camera points, and the telescope centres it."
      : kept != null
        ? `Kept from ${whenKept(kept.from, f.now)}. If you moved the finder, line it up again.`
        : "The telescope will put targets in the eyepiece.",
    tone: "good",
    main: next(f),
    more: sharper,
  };
}

/** One optional swing across the sky, which teaches the console how the base leans. It would end what is photographed. */
export function swing(f: Facts): Act[] {
  const s = step(f, "improve_goto");
  return s !== undefined && !settled(s) && located(f) && !engaged(f)
    ? [{ deed: "align.swing", label: "Sharpen GoTo" }]
    : [];
}

// ---------------------------------------------------------------- moving

const offBy = (g: { error_arcsec: number | null }) =>
  g.error_arcsec != null ? `${apart(g.error_arcsec)} off.` : undefined;

/**
 * It is the swing across the sky, or was: the console names the kind of a move only while it lasts, and
 * of the moves that go to no target the swing is the one this page can ask for.
 */
export const swings = (f: Facts) => {
  const { goto: g, motion } = f.session ?? {};
  if (g == null || g.target_id !== undefined) return false;
  if (motion != null) return motion.tool === "second_sync";
  const s = step(f, "improve_goto");
  return s !== undefined && !settled(s);
};

/**
 * Why a move came to nothing. The console checks every landing against how far the motors turned, and while it is
 * still learning how the telescope stands it can take a good one for a slip, mostly after a Stop halfway. Going again
 * settles that, and turns the telescope only by what is left. From farther off, look at the mount first.
 */
const CLOSE_ARCSEC = 1800;
/** What a first photo of the camera's can show it to look beside the finder. A move just before and one just after differ by that. */
const TOLD_ARCSEC = 2 * 3600;
const SLIPPED = "but the telescope moved";
/** One more look at the last move. */
export function slips(before: Slips | null | undefined, g: GoToProgress | null | undefined): Slips | null {
  if (g?.state === "failed" && g.reason?.includes(SLIPPED))
    return before?.on ? before : { n: (before?.n ?? 0) + 1, on: true };
  // It has arrived, or could not for some other reason. What was stopped, or is on its way, says nothing yet.
  if (g?.state === "done" || g?.state === "failed") return null;
  return before?.on ? { ...before, on: false } : (before ?? null);
}
/** The telescope stands otherwise than it thinks: twice in a row it came out far from where its motors went. */
export function astray(f: Facts, name: string): Pick<View, "title" | "line"> | null {
  const off = f.session?.goto?.error_arcsec;
  if ((f.slips?.n ?? 0) < 2 || (off ?? Infinity) < CLOSE_ARCSEC) return null;
  return {
    title: off != null ? `It came out ${apart(off)} off again` : `Didn't reach ${name} again`,
    line: "Was the base moved?",
  };
}
export const MOVED: Act = { deed: "mount.moved", label: "I moved the base" };
/** As far beside a target, in arcseconds, somebody finds it with the arrows and an eye. */
const IN_VIEW = 1800;
const THERE: Act = { deed: "go.look", label: "Look there" };

export function missed(reason: string, off?: number | null): string {
  const look = "heck the mount for a snag or a slipping clutch.";
  if (reason.includes(SLIPPED))
    return off == null
      ? `The motors turned, but the telescope did not go with them. C${look}`
      : off < TOLD_ARCSEC
        ? `It's ${apart(off)} away. Try again, and if that fails too, c${look}`
        : `It came out ${apart(off)} off. C${look}`;
  if (off == null) return sentence(reason);
  if (reason.startsWith("failed after")) return `It couldn't get closer than ${apart(off)}.`;
  return sentence(reason);
}

/** Why a move was broken off, when nobody asked for that, and whether it can go on. */
function cutShort(reason: string): { line: string; on: boolean } {
  if (/Sun/.test(reason)) return { line: "The Sun is up, and it doesn't move by day.", on: false };
  if (/watchdog/.test(reason))
    return { line: "The telescope's computer lost touch for a moment and stopped it, to be safe.", on: true };
  return { line: slippedAway(reason) ?? sentence(reason), on: true };
}

export function moveView(f: Facts): View {
  const g = f.session?.goto;
  const target = goingTo(f);
  const swinging = swings(f);
  const beside = besideWhich(target);
  const name = beside != null ? `the place beside ${beside}` : called(f, target);
  const place = swinging ? "across the sky" : `to ${name || "the target"}`;
  if (g == null) return { title: "Not moving", tone: "plain", more: [] };
  // Beside a target there is nothing to have in the middle.
  const centring = beside != null ? `Moving ${place}` : `Centring ${name || "the target"}`;
  // After the first landing it looks at the stars and moves a little, two or three times over. That is one thing to
  // whoever is watching, so it keeps one title.
  if (g.correction > 0 && (g.state === "slewing" || g.state === "solving" || g.state === "correcting"))
    return { title: centring, line: offBy(g), tone: "busy", more: [] };
  switch (g.state) {
    case "slewing":
      return { title: `Moving ${place}`, tone: "busy", more: [] };
    case "solving":
      return { title: "Checking where it landed", tone: "busy", more: [] };
    case "correcting":
      return { title: centring, line: offBy(g), tone: "busy", more: [] };
    case "failed": {
      if (dazzled(f)) return { ...atMoon, main: centreAgain, more: [{ deed: "go.choose", label: "Another target" }] };
      const lost = swinging ? null : astray(f, name || "the target");
      const why = g.reason ?? "The telescope stopped before it was there";
      const all = unheard(f, why);
      return {
        title: swinging ? "The swing didn't work" : `Didn't reach ${name || "the target"}`,
        line:
          all ??
          join(
            missed(why, g.error_arcsec),
            // Trying again can't help while the mount is silent, so what might is said here too.
            f.session?.mount?.connected === false ? (unheard(f) ?? helpWith(f, "mount")) : undefined,
          ),
        ...lost,
        tone: "warn",
        main: { deed: swinging ? "align.swing" : "move.again", label: "Try again" },
        more: [
          ...(lost != null ? [MOVED] : []),
          // So near, it is in the eyepiece all the same, and the arrows take it from there.
          ...(!swinging && !camera(f) && (g.error_arcsec ?? Infinity) < IN_VIEW ? [THERE] : []),
          swinging && !linedUp(f)
            ? { deed: "go.align", label: "Go on without it" }
            : { deed: "go.choose", label: swinging ? "Go on without it" : "Another target" },
        ],
      };
    }
    case "halted":
      if (f.session?.mount?.moving) return { title: "Stopping", tone: "busy", more: [] };
      return halted(f, g.reason, swinging, name);
    default:
      return {
        title: name ? `On ${name}` : "There",
        line: g.error_arcsec != null ? `${apart(g.error_arcsec)} from the middle.` : undefined,
        tone: "good",
        more: [],
      };
  }
}

/** A move that was cut short, by Stop or by itself. */
function halted(f: Facts, reason: string | null, swinging: boolean, name: string): View {
  const elsewhere: Act = { deed: "go.choose", label: "Another target" };
  // Silent, it may have stopped or it may not: nobody can tell from here.
  if (f.session?.mount?.connected === false) {
    const all = silence(f);
    return {
      title: all?.title ?? "Mount not answering",
      line:
        all != null
          ? `${all.help} If the telescope keeps moving, use the switch on the mount.`
          : `${helpWith(f, "mount")} If the telescope is still moving, switch it off at the mount.`,
      tone: "warn",
      more: [elsewhere],
    };
  }
  const again: Act | undefined = swinging
    ? { deed: "align.swing", label: "Swing again" }
    : name
      ? { deed: "move.again", label: besideWhich(goingTo(f)) != null ? "Carry on" : `Carry on to ${name}` }
      : undefined;
  const more = swinging && !linedUp(f) ? [{ deed: "go.align" as const, label: "Go on without it" }] : [elsewhere];
  const why = reason != null && !/observer/.test(reason) ? cutShort(reason) : null;
  if (why != null)
    return { title: "It stopped by itself", line: why.line, tone: "warn", main: why.on ? again : undefined, more };
  return {
    title: "Stopped",
    line: swinging ? "It was swinging across the sky." : name ? `It was on its way to ${name}.` : undefined,
    tone: "plain",
    main: again,
    more,
  };
}

// ---------------------------------------------------------------- looking

/**
 * What the telescope is holding, which is not always what was last chosen: a target can be picked, and
 * turned down, while it goes on following the one before.
 */
export const held = (f: Facts) => {
  const { track, target } = f.session ?? {};
  return track?.wanted ? (track.target ?? target) : target;
};

/** The eyepiece has been lined up with the finder. Passed over, where it looks is anyone's guess. */
export const ringed = (f: Facts) => step(f, "line_up")?.state === "done";

/** The Moon goes on among the stars, so a move to it again is what brings it back to the middle. */
export const centreAgain: Act = { deed: "track.back", label: "Centre it again" };
export const atMoon = {
  title: "The Moon",
  line: "It should be there. The Moon is too bright for the finder to check.",
  tone: "plain" as const,
};

// ---------------------------------------------------------------- photographing

export interface Progress {
  stacked: number;
  dropped: number;
  /** Seconds of the photograph so far, and what was asked for. */
  since: number | null;
  left: number | null;
  endsAt: number | null;
  /** 0 to 1. */
  share: number;
}

/**
 * The stack of the photograph on show. Until a run's own begins the console still holds the last
 * one, and that is another target's: never to be shown, saved or counted under this one's name.
 */
export const stackOf = (f: Facts): StackView | null => {
  const { run, stack } = f.imaging ?? {};
  return stack != null && (run == null || run.folder?.split("/").at(-1) === stack.id) ? stack : null;
};

const gone = (from: number, now: number, to: number) => Math.min(1, Math.max(0, (now - from) / Math.max(1, to - from)));

/** The part of the night the plan's own list gives to what is being photographed. */
const planned = (f: Facts) => {
  if (f.alone != null) return f.alone.expected[0];
  const plan = planning(f);
  return plan?.current != null ? plan.expected.find((r) => r.item === plan.current!.item) : undefined;
};

/** When one of a night's photographs has to end although its time is not up: its target sinks, or the Sun rises. */
export const cutAt = (f: Facts, run: ImagingRun): number | null => {
  const its = run.by === "plan" || run.alone != null ? planned(f) : undefined;
  return its != null && (openEnded(run) || its.until === "set" || its.until === "dawn") ? its.end : null;
};

/** Which panel of which mosaic is being photographed. None when it is no mosaic. */
export const panelOf = (f: Facts, run: ImagingRun): { plan: PlanView; item: number; mosaic: number } | null => {
  const plan = f.plan;
  if (run.by !== "plan" || plan == null) return null;
  const { name } = run.target;
  // The middle panel has the target's own name, and that can be on the list by itself too. So what the plan has noted
  // down of the run counts first, and then what it is at, unless that is still the one before.
  const has = plan.items.findIndex(({ saved_runs = [], cut_runs = [] }) =>
    [...saved_runs, ...cut_runs].includes(run.id),
  );
  const on = plan.current?.item ?? -1;
  const named = plan.items[on]?.name === name ? on : plan.items.findIndex((i) => i.name === name);
  const item = has >= 0 ? has : named;
  const panel = plan.items[item]?.panel;
  return panel != null ? { plan, item, mosaic: panel.mosaic } : null;
};

/** A list that was changed since has the rest of the mosaic, without the panels that are finished. This was one of those. */
const strayPanel = (f: Facts, run: ImagingRun): boolean => {
  const { name } = run.target;
  if (run.by !== "plan" || framed(name) == null || f.plan?.items.some((i) => i.name === name)) return false;
  return f.plan?.mosaics?.some((m) => m.name === wholeOf(f, name)) === true;
};
/** Whether it is one panel of a mosaic. That it lies beside its target doesn't say so: somebody may have framed it like that. */
export const isPanel = (f: Facts, run: ImagingRun) => panelOf(f, run) != null || strayPanel(f, run);

/** What one of a list's photographs is of has to be told from the others, and "this spot" could be any of them. */
const standsOn = (f: Facts, run: ImagingRun, name: string) => {
  const listed = f.plan?.items.some((i) => i.name === run.target.name) === true;
  return run.by !== "plan" ? underfoot(name) : listed ? listName(name) : (nearby(name) ?? underfoot(name));
};

/** What is being photographed, in the words people know it by. A mosaic's panels are places in the sky to the console. */
export const runName = (f: Facts, run: ImagingRun): string => {
  const at = panelOf(f, run);
  if (at != null) return nameOf(at.plan, at.item);
  const name = standsOn(f, run, run.target.name);
  return strayPanel(f, run) ? `One panel of ${name}` : name;
};

/** What a place in the sky is a part of: one of a mosaic's panels by what the mosaic is of. A bare spot is only itself. */
export function wholeOf(f: Facts, name: string): string {
  const panel = f.plan?.items.find((i) => i.name === name)?.panel;
  // A panel whose list is gone still says so itself: "M42 19' W 9.5' N".
  return itself((panel && f.plan?.mosaics?.[panel.mosaic]?.name) ?? name);
}

/** The earlier of two moments, of which there may be only one, or none. */
const earlier = (a: number | null, b: number | null) => (a == null ? b : b == null ? a : Math.min(a, b));

/** How far along a run is, by time when it has a time limit and by photos when it has a count. */
export function progress(f: Facts, run: ImagingRun): Progress {
  // The photograph counts its stack's photos once a second. A number that has been said never goes down again.
  const stacked = Math.max(run.subs.stacked, stackOf(f)?.stacked ?? 0);
  const dropped = Object.values(run.subs.dropped).reduce((a, b) => a + b, 0);
  const since = run.stacking_since ?? null;
  // Asked to go on as long as it may, it ends when the target sinks or the Sun rises, and only the console knows when.
  const limit = run.limit_at ?? (since != null ? since + run.settings.duration_s : null);
  const latest = earlier(openEnded(run) ? null : limit, cutAt(f, run));
  const asked = run.settings.subs;
  if (asked != null && since != null) {
    // Until the first photo is in, its exposure is all there is to go by.
    const { settings } = f.imaging ?? {};
    const exposure = stackOf(f)?.shortened?.taken_s ?? (settings != null ? settings.exposure_ms / 1000 : null);
    // The next photo begins before the last one is stacked, so the camera's photos are what the pace goes by.
    const taken = stackOf(f)?.taken ?? stacked + dropped;
    const toCome = asked - stacked - Math.max(0, taken - stacked - dropped);
    const { frame } = f.imaging ?? {};
    const began =
      (frame?.state === "exposing" || frame?.state === "receiving") && (frame.requested_at ?? since) > since
        ? frame.requested_at!
        : null;
    const each = taken > 0 ? ((began ?? f.now) - since) / taken : exposure;
    if (each != null) {
      // Less what the one under way has had, but never less than what those after it take.
      const rest = began == null ? toCome * each : Math.max(toCome * each - (f.now - began), (toCome - 1) * each);
      const left = Math.max(0, Math.min((latest ?? Infinity) - f.now, rest));
      return { stacked, dropped, since, left, endsAt: f.now + left, share: Math.min(1, stacked / asked) };
    }
  }
  const left = latest != null ? Math.max(0, latest - f.now) : null;
  const share = latest != null && since != null ? gone(since, f.now, latest) : 0;
  return { stacked, dropped, since, left, endsAt: latest, share };
}

/** One part of getting ready to photograph. */
export interface Part {
  name: string;
  /** What people call it, beside its number. */
  also?: string;
  /** The target it is about, where the name says more than that. */
  of?: string;
  /** `none`: it has had its turn and nothing came of it. */
  state: "done" | "now" | "ahead" | "none";
  words: string;
}

/** What a photograph is of, also where that is one panel of a mosaic, was framed, or has no name. */
const subject = (f: Facts, run: ImagingRun) => capital(standsOn(f, run, wholeOf(f, run.target.name)));
/** The stars looked wide to a photograph's own check, and that was the glow of what it is of. */
const misled = (f: Facts, run?: ImagingRun | null) => run != null && inItsGlow(run, subject(f, run));
/** What that check has found, as far as it can be believed. */
export const judged = (f: Facts, run: ImagingRun) => (misled(f, run) ? "unmeasurable" : run.focus?.verdict);

const FOCUS: Record<string, string> = {
  good: "Sharp",
  slightly_soft: "A little soft",
  clearly_out: "Soft",
  unmeasurable: "Couldn't tell",
  no_record: "Not measured",
};

/** What a run does before its first photo counts, and how far it has got. */
export function lead(f: Facts, run: ImagingRun): Part[] {
  const aiming = run.centring != null;
  const at =
    { slewing: 0, tracking: aiming ? 2 : 0, first_frame: 1, focus_check: 1, focus_pause: 1, solving: 2, centring: 2 }[
      run.state as string
    ] ?? 3;
  const state = (i: number) => (i < at ? "done" : i === at ? "now" : "ahead");
  const panel = panelOf(f, run);
  const going = f.session?.goto;
  const rest = toGo(f);
  const { duration_s, subs } = run.settings;
  const ends = earlier(f.now + duration_s, cutAt(f, run))!;
  // From where it stands it only has to come to rest first.
  if (run.bare != null)
    return [
      { name: `Follow ${runName(f, run)}`, state: "now", words: "Settling" },
      { name: "Photograph", state: "ahead", words: `${span(duration_s)}, to ${clock(ends)}` },
    ];
  const verdict = judged(f, run);
  return [
    {
      name: `Go to ${panel != null ? placeOf(panel.plan, panel.plan.items[panel.item]!) : runName(f, run)}`,
      state: state(0),
      words:
        at > 0
          ? "There"
          : run.state === "tracking"
            ? "Settling"
            : going != null && going.correction > 0 && going.error_arcsec != null
              ? `${apart(going.error_arcsec)} off`
              : going?.state === "solving"
                ? "Checking where it landed"
                : sentence((rest != null && way(rest.turn, rest.tilt)) || "Moving").replace(/\.$/, ""),
    },
    {
      name: "Check the focus",
      state: state(1),
      words:
        at > 1 || run.state === "focus_pause"
          ? (FOCUS[verdict ?? ""] ?? "Done")
          : at === 1
            ? run.state === "first_frame"
              ? "First photo"
              : "A few short photos"
            : "",
    },
    {
      name: "Centre it",
      state: state(2),
      words:
        at === 2
          ? run.centring != null
            ? `${apart(run.centring.offset_arcsec)} off`
            : "Matching the stars"
          : at > 2
            ? "Done"
            : "",
    },
    {
      name: "Photograph",
      state: state(3),
      words:
        subs != null
          ? count(subs, "photo")
          : openEnded(run) && cutAt(f, run) == null
            ? "As long as it can"
            : `${span(ends - f.now)}, to ${clock(ends)}`,
    },
  ];
}

/** The longest a run may be asked for, in seconds: someone who asks for that wants as much as there is. */
export const LONGEST_S = 43_200;
const openEnded = (run: ImagingRun) => run.settings.subs == null && run.settings.duration_s >= LONGEST_S;

/** Why a photograph's target was let go, and what to do with your hands first. */
export function slippedAway(reason = "", detail?: string): string | undefined {
  if (reason.includes("power-cycled")) return "The mount lost power and came back.";
  if (reason === "link_lost" || reason.includes("lost link"))
    return "The mount stopped answering. Check its power and cable first.";
  if (reason === "mount_error") return "The mount stopped answering.";
  return detail != null ? sentence(detail) : undefined;
}

/** Calling off one of a night plan's photographs calls off the plan, so the button says that. */
const calledOff = (run: ImagingRun): Act => ({
  deed: "run.end",
  label: run.by === "plan" ? "End the night" : "Cancel",
});

/** A list that is on takes no change. This holds it up, and what is missing goes back on it. */
const CHANGE: Act = { deed: "plan.change", label: "Change" };

const ENDING: View = { title: "Ending the night", tone: "busy", more: [] };

/** What to look at when two photographs in a row came to nothing, by how the last one ended. */
export const LOOK_AT: Record<string, string> = {
  mount_failed: "Check the mount for a snag or a slipping clutch.",
  link_lost: "Check the mount's power and cable.",
  camera_failed: "Check the camera's power and cable.",
  save_failed: "Check that the disk has room.",
};

/** Between two of a night plan's photographs, and while it puts the telescope away. */
function betweenView(f: Facts, plan: PlanView): View {
  const more: Act[] = [{ deed: "run.end", label: "End the night" }, CHANGE];
  const line = coolingAgain(f);
  const first = plan.expected[0]?.item;
  const next = first != null && plan.items[first] != null ? nameOf(plan, first) : null;
  const at = plan.next != null ? clock(plan.next.at) : null;
  const again = at != null && `It tries again at ${at}.`;
  // The camera is not in use in a pause, and a focuser that has slipped is one of the reasons for it.
  const paused: Act[] = [more[0]!, { deed: "focus.start", label: "Focus" }, CHANGE];
  if (triesAgain(plan))
    return {
      title: `Can't ${unbegun(plan) ? "start" : "go on"} yet`,
      line: join(inTheWay(plan.message), again),
      tone: "warn",
      more: plan.state === "paused" ? paused : more,
    };
  switch (plan.state) {
    case "resting":
      // Ended by someone at the telescope it goes nowhere: it only closes its books.
      return moving(f)
        ? {
            title: "Putting the telescope away",
            line: turnedDown(plan) ?? "The night is over.",
            tone: "busy",
            more: [],
          }
        : ENDING;
    case "paused":
      return {
        title: "Nothing saved, twice in a row",
        line: join(
          // Without its pictures nobody knows where the telescope points, and that looks like a mount that slips.
          fellSilent(f, "finder_camera")
            ? "It needs the finder camera's pictures."
            : (LOOK_AT[f.imaging?.run?.ended?.reason ?? ""] ?? "Check for cloud or dew."),
          again,
        ),
        tone: "warn",
        more: paused,
      };
    case "waiting": {
      // What it waits for the console says: a mosaic's hours are those in which the camera's frame lies along it.
      const once = plan.message?.startsWith("Waiting for the camera's frame to lie along")
        ? "the camera's frame lies along its panels"
        : "it's high enough";
      return {
        title: next != null ? `${capital(next)} is next` : "Waiting for the next target",
        line: at != null ? `It starts at ${at}, once ${once}.` : undefined,
        tone: "busy",
        more,
      };
    }
    default: {
      const run = f.imaging?.run;
      // The photograph it was at is over, and the plan has not come to that yet. One that was ended ends the night.
      const past = run != null && plan.current?.run === run.id;
      if (past && run.ended?.reason === "stopped") return ENDING;
      const restarted = plan.alerts?.some((a) => a.kind === "restarted" && f.now - a.at < 120);
      if (plan.current == null && restarted)
        return {
          title: next != null ? `Going back to ${next}` : "Going on",
          line: "The telescope's computer restarted. This takes about a minute.",
          tone: "busy",
          more,
        };
      // Held up by hand, to focus or for a change, it often goes on with the very target it was at.
      const [at, to] = [plan.current?.item ?? -1, plan.items[plan.current?.item ?? first ?? -1]];
      if (run?.ended?.reason === "stopped" && to?.name === run.target.name)
        return { title: `Going back to ${subject(f, run)}`, line, tone: "busy", more };
      // Asked a moment before the last photograph ended, the plan still names that one.
      const known = plan.items[at] != null && plan.items[at].name !== run?.target.name;
      const name = known ? nameOf(plan, at) : null;
      // Of a mosaic mostly the next panel comes after one, and that is no other target.
      const last = run != null ? panelOf(f, run) : null;
      const then = plan.items[plan.expected.find((r) => r.item !== last?.item)?.item ?? -1];
      const same = last != null && then?.panel?.mosaic === last.mosaic;
      // After the last of them nothing is left, and the plan has not come to that yet.
      const left = plan.expected.some((r) => r.item !== at);
      const on = name ?? (same ? "the next panel" : left ? "the next target" : null);
      const title =
        unbegun(plan) && !past
          ? `Starting ${name != null ? `with ${name}` : "the night"}`
          : on != null
            ? `Going on to ${on}`
            : "Going on";
      return { title, line, tone: "busy", more };
    }
  }
}

/**
 * A night plan that has ended, while that is still the last thing that happened. It can end before it has
 * photographed anything, or on its way from one target to the next.
 */
export const planOver = (f: Facts): PlanView | null => {
  const { plan, session } = f;
  const run = f.imaging?.run;
  if (!camera(f) || plan?.ended == null || f.now - plan.ended.at >= NIGHT_S || running(f) != null) return null;
  // It lets go of the sky at its end. So whatever is followed now was asked for since, like any later photograph, also
  // one that the telescope's computer went down in the middle of.
  const later = run?.started_at ?? startOf(f.imaging?.unfinished_run ?? "");
  if (session?.track?.wanted || later > plan.ended.at) return null;
  const target = session?.target;
  const its = target == null || target.id === run?.target.id || plan.items.some((i) => i.name === exactly(target));
  return its ? plan : null;
};

const PLAN_ENDED: Record<string, { title: string; line?: string; tone: View["tone"] }> = {
  done: { title: "The night is done", tone: "good" },
  night_end: { title: "The night is done", line: "It went on until dawn.", tone: "good" },
  stopped: { title: "You ended the night", tone: "plain" },
  plan_stopped: { title: "You ended the night", tone: "plain" },
  pushed_away: { title: "The telescope was pushed", line: "That ended the night.", tone: "warn" },
  failing: { title: "The night was given up", line: "Nothing could be saved for an hour and a half.", tone: "warn" },
  observer: {
    title: "The night ended early",
    line: "Its photograph was ended from somewhere else, and the rest of the list with it.",
    tone: "plain",
  },
  interrupted: {
    title: "The night was cut short",
    line: "The telescope's computer went down and was not back before sunrise.",
    tone: "warn",
  },
};

export const unbegun = (plan: PlanView) => plan.items.every((i) => i.runs === 0);

/** The camera has been turned since its flats were taken, by so many degrees. The console goes on using them all the same. */
export const turnedBy = (f: Facts) => f.imaging?.calibration?.match?.flat_turned_deg ?? null;

/**
 * What the last photo went without, and those to come need not. Darks can be taken there and then. Flats take an even
 * light, and by `day` there is one.
 */
export function lacking(f: Facts, day: boolean): Act[] {
  const match = taking(f) == null ? f.imaging?.calibration?.match : undefined;
  if (match?.missing.includes("dark")) return [{ deed: "go.darks", label: "Take darks" }];
  const flats = match?.missing.includes("flat") || (match != null && turnedBy(f) != null);
  return day && flats ? [{ deed: "go.flats", label: "Take flats" }] : [];
}

/** Why the console would not begin the next photograph, out of the message it puts that in. */
function turnedDown(plan: PlanView): string | undefined {
  const why = /run was refused: (.+?)\.* The imaging plan ended/.exec(plan.ended?.message ?? plan.message)?.[1];
  return why && `The ${unbegun(plan) ? "first" : "next"} photograph couldn't start: ${why}.`;
}

function overView(f: Facts, plan: PlanView): View {
  const { items, night } = plan;
  const { reason, message } = plan.ended!;
  // Pushed, ended by hand or given up on, it can go on from what each target has.
  const on = unfinished(plan, f.now) && night != null && f.now < night.end - 900 && goesFurther(plan);
  const again: Act = { deed: "plan.on", label: unbegun(plan) ? "Try again" : CARRY_ON };
  const other: Act = { deed: "go.choose", label: "Choose a target" };
  const byHand = /stopped$/.test(reason);
  const why = turnedDown(plan);
  const known = PLAN_ENDED[reason] ?? {
    title: unbegun(plan) ? "The night couldn't start" : "The night ended early",
    line: why,
    tone: "warn" as const,
  };
  // Each panel is a picture of its own, and what makes one of them is for a computer.
  const mosaics = (plan.mosaics ?? []).map((_, i) => ({ ...tally(plan, i), ...nightsOf(plan, i) }));
  const panels = mosaics.reduce((sum, m) => sum + m.all, 0);
  const rest = mosaics.reduce((sum, m) => sum + m.all - m.done, 0);
  // Over more nights than one a panel that has had this one is not missing, though it is not done (101 US10-S6).
  const missing = mosaics.reduce((sum, m) => sum + m.missing, 0);
  const mosaic =
    panels === 0
      ? undefined
      : rest === 0
        ? `${every(panels, "panel")} are done. Join them on a computer.`
        : missing === 0
          ? undefined
          : `${count(missing, "panel")} ${missing > 1 ? "are" : "is"} left${on ? "" : " for another night"}.`;
  const later = goesOnFrom(plan, f.now);
  // What was photographed up to a power cut is in no picture, and the console goes on from there with another one. Where
  // that is all there is, its row says so.
  const cut = items.filter((i) => (i.cut_runs?.length ?? 0) > 0 && (i.panel != null || pictured(i)));
  const some = cut.filter((i) => i.panel != null).length;
  const whose = [
    ...cut.flatMap((i) => (i.panel != null ? [] : [plainly(i.name)])),
    ...(some > 0 ? [some > 1 ? `${some} panels` : "one panel"] : []),
  ];
  const loose = whose.length > 0 && `Some photos of ${whose.join(" and ")} are on the disk, not stacked.`;
  const { line: where, failed } = leftAt(f, plan);
  return {
    ...known,
    line:
      PLAN_ENDED[reason] == null && why == null ? sentence(message) : join(known.line, mosaic, ...later, loose, where),
    tone: failed ? "warn" : known.tone,
    main: on && !byHand ? again : other,
    more: [...(on ? [byHand ? again : other] : []), ...lacking(f, night != null && f.now > night.end)],
  };
}

export function shootView(f: Facts): View {
  const run = f.imaging?.run;
  const target = f.session?.target;
  const plan = planning(f);
  if (plan != null && running(f) == null) return betweenView(f, plan);
  // Held up to focus, it goes on from here once that is done, on whichever phone that was.
  if (resuming(f) && focusing(f, false) == null)
    return {
      title: "Tonight's list is waiting",
      tone: "plain",
      main: { deed: "plan.on", label: CARRY_ON },
      more: [
        { deed: "focus.start", label: "Focus again" },
        { deed: "go.choose", label: "Next target" },
      ],
    };
  const over = planOver(f);
  if (over != null) return overView(f, over);
  const cut = cutNews(f);
  if (cut != null) {
    // A panel is of no use without the others.
    const again = target != null && underfoot(exactly(target)) === cut;
    return {
      // "This spot" it is only to somebody whose telescope is still meant to be on it.
      title: `${!again && cut === SPOT ? "A spot in the sky" : capital(cut)} was cut short`,
      line: "The telescope's computer went down in the middle of it. The photos up to then are on its disk, not stacked.",
      tone: "warn",
      main: again
        ? { deed: "run.start", label: `Photograph ${cut} again` }
        : { deed: "go.choose", label: "Choose a target" },
      more: again ? [{ deed: "go.choose", label: "Another target" }] : [],
    };
  }
  // Before the first one of a night the page is somewhere else.
  if (run == null || (run.state === "ended" && (run.ended == null || (target != null && target.id !== run.target.id))))
    return {
      title: "Nothing is being photographed",
      tone: "plain",
      main: { deed: "go.choose", label: "Choose a target" },
      more: [],
    };
  const between = whileAlone(f, run);
  if (between != null) return between;
  const name = runName(f, run);
  const cancel = calledOff(run);
  const listed = run.by === "plan" ? [CHANGE] : [];
  const stops = [cancel, ...listed];
  const end = run.by === "plan" ? cancel : { ...cancel, label: "End and save" };
  const ends = [end, ...listed];
  // Getting ready is a short list of its own, with where it has got to: see `lead`.
  const ready = (title: string): View => {
    const { line = coolingAgain(f) ?? stay(f, run), more } = unjudged(f, run);
    return { title, quiet: true, line, tone: "busy", more: [...stops, ...more] };
  };
  /** It photographs, or waits for a moment until the telescope is steady. */
  const under = (): View => {
    const p = progress(f, run);
    const left = p.left != null ? `${span(p.left)} left` : null;
    const plain = run.bare != null ? whilePlain(f, run, left, end) : null;
    if (plain != null) return plain;
    // With others to come, that is only how long this one has.
    const several = run.by === "plan" && (f.plan?.items.length ?? 0) > 1;
    const { line, more, wrong } = soFar(f, run);
    return {
      title: left == null ? `Photographing ${name}` : several ? `${capital(name)}, ${left}` : left,
      line,
      tone: wrong ? "warn" : "good",
      more: [...ends, ...more.filter(({ deed }) => deed !== CHANGE.deed)],
    };
  };
  switch (run.state) {
    case "slewing":
      return ready(`Moving to ${name}`);
    case "tracking":
      return ready(`On ${name}`);
    case "first_frame":
      return ready("Taking a first photo");
    case "focus_check":
      return ready("Checking the focus");
    case "focus_pause":
      return f.carriedOn || !asking(f) ? ready("Carrying on") : focusPause(f, run, cancel);
    case "solving":
      return ready("Checking the aim");
    case "centring":
      return ready(`Centring ${name}`);
    case "going_back":
    case "paused_by_tracker": {
      const track = f.session?.track;
      // Nothing is holding the target any more, and only a person can put that right.
      if (track != null && !track.wanted && !moving(f))
        return {
          title: `It stopped following ${name}`,
          line: join(slippedAway(track.ended_reason, track.ended_detail), "The photos so far are safe."),
          tone: "warn",
          main: { deed: "track.on", label: `Go back to ${name}` },
          more: ends,
        };
      // It is there a while before it is steady, and then nobody has to leave it still any more.
      if (run.state === "going_back")
        return moving(f) || run.message.startsWith("Going back to ")
          ? { title: `Going back to ${name}`, line: "Photos start again when it's there.", tone: "busy", more: ends }
          : {
              title: "The telescope was pushed",
              line: "Leave it still for a minute and it goes back by itself.",
              tone: "busy",
              more: ends,
            };
      if (track?.state === "keyhole_wait")
        return {
          title: `${capital(name)} is passing overhead`,
          line: "This mount can't follow straight up. Photos start again by themselves.",
          tone: "busy",
          more: ends,
        };
      return under();
    }
    case "stacking":
      return under();
    case "ended":
      return doneView(f, run);
    default: {
      // A console newer than this page may have a word for it that the page has not learnt.
      const { message } = run as { message?: string };
      return { title: `Photographing ${name}`, line: message && sentence(message), tone: "busy", more: ends };
    }
  }
}

/**
 * Until its first photo is in, a photograph can still ask something, and whoever has put the phone away does not hear
 * it. With a list the phone can go at once: that takes care of itself. The longer the photos are, the longer it takes.
 */
function stay(f: Facts, run: ImagingRun): string | undefined {
  if (run.by === "plan") return undefined;
  if (run.bare != null) return "Stay until the first photo is in.";
  const each = (f.imaging?.settings?.exposure_ms ?? 0) / 1000;
  return `Stay until the first photo is in, up to ${Math.max(4, Math.ceil(each / 3.125))} min.`;
}

/** It goes on by itself although nobody knows how sharp it is, and whoever wants to know can still see to that. */
function unjudged(f: Facts, run: ImagingRun): { line?: string; more: Act[] } {
  const why = f.goesOn?.why;
  if (why == null) return { more: [] };
  return { line: whyItGoesOn(why, subject(f, run)), more: [{ deed: "focus.start", label: "Focus again" }] };
}

function focusPause(f: Facts, run: ImagingRun, cancel: Act): View {
  const target = subject(f, run);
  const refocus: Act = { deed: "focus.start", label: "Refocus" };
  const anyway: Act = { deed: "run.anyway", label: "Photograph anyway" };
  const sure = judged(f, run) === "unmeasurable";
  return {
    ...asks(f, run, target, (width) => wide(f, width)),
    tone: "warn",
    main: sure ? anyway : refocus,
    more: [sure ? refocus : anyway, cancel],
  };
}
