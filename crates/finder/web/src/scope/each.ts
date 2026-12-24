// How each photo is taken: its length, the gain and the temperature, as somebody set them, and the one line about what
// comes of that. The console sets the camera otherwise for a while, for a star that is focused or where the sky turns too
// fast, and it forgets the length whenever it is switched off. Pure, like the guide.
import {
  planActive,
  type ImagingCameraInfo,
  type ImagingRange,
  type ImagingSettingsEdit,
  type ImagingView,
} from "../api";
import { course, darksNote, stuck, type Alike } from "./darks";
import { chill } from "./gear";
import { itself } from "./framing";
import { focusing, held, knownAs, planning, progress, running, runName, taking, type Facts } from "./guide";
import type { Place } from "./place";
import { celsius, clock, shutter } from "./words";

/** The lengths that less and more go through, in seconds. Whoever wants another one types it. */
export const SECONDS = [0.5, 1, 2, 3, 5, 8, 10, 12.5, 15, 20, 25, 30, 45, 60];

/** The next shorter length and the next longer one that this camera takes. */
export function beside(at: number, camera: ImagingCameraInfo | undefined): { less?: number; more?: number } {
  const { min = 0, max = Infinity } = camera?.exposure_ms ?? {};
  const fits = SECONDS.filter((s) => s * 1000 >= min && s * 1000 <= max);
  return { less: fits.filter((s) => s < at - 0.01).at(-1), more: fits.find((s) => s > at + 0.01) };
}

// ---------------------------------------------------------------- as somebody set it

/** How the photos of the last photograph this phone has seen were taken, whoever asked for it, or what was set here since. */
export interface Last {
  /** The stack they went into. */
  of: string | null;
  exposure_ms: number;
  gain: number | null;
  /** Another camera's gain says nothing about this one. */
  camera: string;
}

/** What is to be kept of one more answer: the same as before where nothing about it is new. */
export function lastSeen(v: ImagingView, before: Last | null): Last | null {
  const { stack, settings, camera } = v;
  if (stack == null || settings == null || camera == null || stack.stacked === 0) return before;
  const on = stack.state === "stacking";
  // What is set once it has ended says nothing about its photos any more.
  if (!on && before?.of === stack.id) return before;
  const asked = stack.shortened != null ? stack.shortened.asked_s * 1000 : undefined;
  const exposure_ms = asked ?? (on ? settings.exposure_ms : stack.reference?.exposure_ms);
  if (exposure_ms == null) return before;
  const { gain } = settings;
  const same = before?.of === stack.id && before.exposure_ms === exposure_ms && before.gain === gain;
  return same ? before : { of: stack.id, exposure_ms, gain, camera: camera.model };
}

/** The same once somebody has set the camera here: what is chosen stays, also when it is what the console begins with. */
export const setHere = (v: ImagingView, before: Last | null): Last | null =>
  v.settings == null || v.camera == null
    ? before
    : {
        of: v.stack?.id ?? before?.of ?? null,
        exposure_ms: v.settings.exposure_ms,
        gain: v.settings.gain,
        camera: v.camera.model,
      };

/** The length the console begins with whenever it is switched on. */
const START_MS = 1000;

/**
 * What the console has still to be told of how the last photograph was taken. It says of itself that it is set to one
 * second then, and whoever did not look would photograph all night like that.
 */
function untold(v: ImagingView, last: Last | null): ImagingSettingsEdit | undefined {
  const { settings: s, camera: c, run, stack } = v;
  if (last == null || s == null || c == null || last.camera !== c.model) return undefined;
  if (run != null || stack != null || s.exposure_ms !== START_MS) return undefined;
  const { exposure_ms, gain } = last;
  const within = (at: number, range: ImagingRange | null) => range != null && at >= range.min && at <= range.max;
  const ahead: ImagingSettingsEdit = {
    ...(exposure_ms !== s.exposure_ms && within(exposure_ms, c.exposure_ms) && { exposure_ms }),
    ...(gain != null && gain !== s.gain && within(gain, c.gain) && { gain }),
  };
  return Object.keys(ahead).length > 0 ? ahead : undefined;
}

/** The camera as it is to be, where the console has it otherwise just now or does not know yet. */
export function asAsked(v: ImagingView, last: Last | null): ImagingView {
  if (v.settings == null) return v;
  const short = v.stack?.state === "stacking" ? v.stack.shortened : undefined;
  if (short != null) return { ...v, settings: { ...v.settings, exposure_ms: short.asked_s * 1000 } };
  const ahead = untold(v, last);
  return ahead == null ? v : { ...v, settings: { ...v.settings, ...ahead }, ahead };
}

/**
 * Switched on again in the middle of a list, the console goes on with that by itself a minute later, but with photos of
 * one second. Nobody asks for anything then, so a phone that has seen how the ones before were taken has to say so.
 */
export const forgotten = ({ imaging, alone, plan }: Facts, last: Last | null): boolean =>
  imaging?.ahead != null && planActive(alone ?? plan) && imaging.unfinished_run?.split("/").at(-1) === last?.of;

// ---------------------------------------------------------------- the line

/** Until when nothing can be changed about it, because something has the camera. Null while nothing has. */
export function fixed(f: Facts): string | null {
  const run = running(f);
  const plan = planning(f);
  const set = taking(f);
  const until = (what: string, at: number | null | undefined) =>
    `They stay like this until ${what}${at != null ? ` at ${clock(at)}` : ""}.`;
  if (plan != null) return until("tonight's list is done", plan.expected.at(-1)?.end);
  if (f.alone?.state === "resting") return until("the telescope is put away", null);
  if (run != null) return until(`${runName(f, run)} is done`, progress(f, run).endsAt);
  if (set != null) return until(`the ${set.kind === "dark" ? "darks" : "flats"} are done`, course(f)?.to);
  return focusing(f, false) != null ? until("you're done focusing", null) : null;
}

/** Up to this long the next photo is there before the last one has been dealt with, and some are never used. */
const SHORT_S = 3;

/** Where the sky turns too fast for a length the console halves it until it fits. It takes no less than a second for that. */
function halved(at: number, v: ImagingView): number | undefined {
  const most = v.steering?.longest_exposure_s;
  if (typeof most !== "number") return undefined;
  const least = Math.max(1, (v.camera?.exposure_ms?.min ?? 0) / 1000);
  let takes = at;
  while (takes > most && takes / 2 >= least) takes /= 2;
  return takes;
}

/**
 * What there is to say about how the camera is set: the first of these that is so. `here`: the photos are to be taken
 * where the telescope is now. What the sky allows is known of no other place. A photograph looks an hour ahead for that,
 * and the console says what it would take then. One of a few minutes, `soon` over, goes by how the sky turns now.
 */
export function eachLine(f: Facts, here: boolean, alike?: Alike | null, soon = false): string | undefined {
  const v = f.imaging;
  if (v?.settings == null) return undefined;
  const at = v.settings.exposure_ms / 1000;
  const ahead = v.ahead?.exposure_ms == null ? v.steering?.would_take_s : undefined;
  const takes = !here ? undefined : soon ? halved(at, v) : ahead;
  if (takes != null && takes < at - 0.01) return `Too long here: it takes ${shutter(takes)} each.`;
  if (at <= SHORT_S) return "So short, it can't use them all.";
  const { temp_c, cooler_power } = v.status ?? {};
  if (temp_c != null && stuck(f) && temp_c > (v.settings.set_temp_c ?? temp_c) + 1)
    return `${(cooler_power ?? 0) >= FULL ? "At full power it" : "It"} gets no colder than ${celsius(temp_c)}.`;
  return darksNote(v, alike);
}
/** So many percent of the cooler's power are all of it. */
const FULL = 95;

/** Whether what is on the page is where the telescope is now. A night's list is of several places. */
export const isHere = (f: Facts, { stage, target }: Place) =>
  stage !== "add" && stage !== "night" && (target == null || target === itself(knownAs(f, held(f))));

/** Whoever opens the page in the middle of flats is told only how long those are. */
export function lengthKnown(f: Facts): boolean {
  const set = taking(f);
  return set?.kind !== "flat" || set.exposure_ms !== f.imaging?.settings?.exposure_ms;
}

/** The temperature the camera is kept at, or that it is not kept at any. */
export const cooledTo = (f: Facts) => (f.imaging?.settings?.cooler_on ? `${chill(f)} °C` : "Off");
