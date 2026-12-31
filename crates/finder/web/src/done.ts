// What is said once a photograph is over: what came of it, where the telescope is now, and what somebody at it does
// next. Pure, like the guide.
import type { ImagingRun, StackView } from "./api";
import { aloneEnd, leftAt } from "./alone";
import { plainEnd } from "./bare";
import { DROPS_CAUSE, light, matching, refused } from "./during";
import { SPOT } from "./framing";
import { chilliness, warm } from "./gear";
import {
  astray,
  calledHere,
  camera,
  held,
  isPanel,
  lacking,
  missed,
  MOVED,
  planning,
  runName,
  slippedAway,
  stackOf,
  turnedBy,
  type Act,
  type Facts,
  type View,
} from "./guide";
import { nightOf } from "./sky/astro";
import { listName } from "./sky/nearby";
import { apart, capital, clock, count, degrees, join, sentence } from "./words";

// ---------------------------------------------------------------- where the telescope is left

/** Sunlight in an open tube burns, so until when that has to be shut is said with the hour. */
export function cap(sunrise: number | null | undefined, now: number): string {
  if (sunrise == null) return "Cap the tube before sunrise.";
  return now > sunrise ? "If the tube is still open, cap it now." : `Cap the tube before ${clock(sunrise)}.`;
}
/** When the Sun comes up after that. */
export function sunrise(f: Facts, after: number): number | null {
  const site = f.session?.site;
  return site != null ? (nightOf({ lat: site.lat_deg, lon: site.lon_deg }, after)?.rise ?? null) : null;
}

const following = (f: Facts) => f.session?.track?.wanted === true;
/** It goes on following by itself, and nobody has to guess whether it does. */
function stands(f: Facts, since: number): string {
  if (!following(f)) return `It stands still. ${cap(sunrise(f, since), f.now)}`;
  // A place in the sky without a name is not followed but held.
  const name = calledHere(f, held(f)) || SPOT;
  return `It still ${name === SPOT ? "holds" : "follows"} ${name}.`;
}

// ---------------------------------------------------------------- why it ended

/** Whether the finder still saw stars it knows when a photograph ended. Null: this phone wasn't there. */
export interface Witness {
  of: string;
  matching: boolean | null;
}
export function witnessed(before: Witness | null | undefined, f: Facts): Witness | null {
  const run = f.imaging?.run;
  if (run?.ended == null) return null;
  if (before?.of === run.id) return before;
  return { of: run.id, matching: f.now - run.ended.at < 60 ? matching(f) : null };
}

interface Over extends Pick<View, "title" | "line" | "tone"> {
  /** What to do about it, where that is not to photograph it once more. */
  first?: Act;
  /** What else could be done about it. */
  also?: Act;
}

/** How long each photo was open. The console makes them shorter by itself where the corners would smear. */
function each(f: Facts): number {
  const stack = stackOf(f);
  if (stack != null && stack.stacked > 0) return stack.exposure_s / stack.stacked;
  return stack?.shortened?.taken_s ?? (f.imaging?.settings?.exposure_ms ?? 0) / 1000;
}
/** From this long on it isn't for want of light that a photo has no stars. */
const PLENTY_S = 10;

/** The most of what was wrong in the ten minutes that came to nothing: the console counts them in its message. */
function mostly({ message }: { message: string }): string | undefined {
  const by = new Map<string, number>();
  for (const [, why, n] of /\(([^()]*)\)/.exec(message)?.[1]?.matchAll(/([a-z ]+?) (\d+)/g) ?? []) {
    const cause = DROPS_CAUSE[why!.trim().replaceAll(" ", "_")] ?? "other";
    by.set(cause, (by.get(cause) ?? 0) + Number(n));
  }
  return [...by].sort((a, b) => b[1] - a[1])[0]?.[0];
}

function starless(f: Facts, run: ImagingRun, kept: string | false): Over {
  const cause = run.ended!.reason === "subs_failing" ? mostly(run.ended!) : undefined;
  if (cause === "soft")
    return {
      title: "Its last photos were soft",
      line: join("Check the focus.", kept),
      tone: "warn",
      first: { deed: "focus.start", label: "Focus again" },
    };
  if (cause === "steady")
    return { title: "Its last photos weren't steady", line: join("Wind, or a cable?", kept), tone: "warn" };
  const saw = f.witness?.of === run.id ? f.witness.matching : null;
  const title = "It lost sight of the stars";
  if (saw == null)
    return { title, line: join("Cloud, dew, or photos too short for enough stars.", kept), tone: "warn" };
  if (!saw) return { title, line: join("Cloud, dew or a tree, most likely.", kept), tone: "warn" };
  return each(f) < PLENTY_S
    ? {
        title: "Too few stars in its photos",
        line: join("The finder still sees stars, so it's no cloud. Take longer ones.", kept),
        tone: "warn",
        first: { deed: "run.longer", label: "Photograph it again" },
      }
    : {
        title: "Sharp photos that match nothing",
        line: join("Was the finder off, or knocked?", kept),
        tone: "warn",
        first: { deed: "finderline.start", label: "Line up the finder" },
      };
}

/** Why it ended, in the watcher's words. `kept` is what there is to show for it, false where that is nothing. */
function ending(f: Facts, run: ImagingRun, name: string, kept: string | false): Over {
  const ended = run.ended!;
  const nothing = kept || "Nothing was saved.";
  switch (ended.reason) {
    case "duration_limit":
    case "count_limit":
      return { title: `${capital(name)} is done`, line: nothing, tone: "good" };
    // Of a plain stack it is not known who has ended it, and that is said only where nothing came of it: see `plainEnd`.
    case "elsewhere":
    case "stopped": {
      const got = kept && `${light(stackOf(f)) ?? "Stacked and saved"}.`;
      return got
        ? { title: `${count(run.subs.stacked, "photo")} of ${name}`, line: got, tone: "plain" }
        : { title: "You stopped it", line: nothing, tone: "plain" };
    }
    case "too_low":
      return { title: `${capital(name)} got too low`, line: nothing, tone: "good" };
    case "sun_up":
      return { title: "The Sun came up", line: nothing, tone: "good" };
    case "pushed_away":
      return { title: "The telescope was pushed", line: `It could not get back to ${name}. ${nothing}`, tone: "warn" };
    case "link_lost":
      return { title: "The mount stopped answering", line: `Check its power and cable. ${nothing}`, tone: "warn" };
    case "focus_timeout":
      return { title: "Waited too long for focus", line: nothing, tone: "warn" };
    case "subs_failing":
    case "solver_failing":
      return starless(f, run, kept);
    case "camera_failed":
      return { title: "The camera stopped answering", line: `Check its power and cable. ${nothing}`, tone: "warn" };
    case "not_centred":
      return {
        title: `Couldn't centre ${name}`,
        line: join(run.centring && `It was still ${apart(run.centring.offset_arcsec)} off.`, nothing),
        tone: "warn",
      };
    case "mount_failed": {
      // The console wraps its reason in words about Track. Only the reason is of use here.
      const why = /^Ended: Track ended and the run with it: (.+?)\. Check the mount, /.exec(ended.message)?.[1];
      if (why == null) break;
      const { goto } = f.session ?? {};
      const line = slippedAway(why) ?? missed(why, goto?.error_arcsec);
      if (kept || goto?.state !== "failed") return { title: "It had to stop", line: join(line, nothing), tone: "warn" };
      const lost = astray(f, name);
      return { title: `Didn't reach ${name}`, line, tone: "warn", ...lost, ...(lost != null && { also: MOVED }) };
    }
  }
  const words = sentence(ended.message.replace(/^(Ended|Stopped|Finished):\s*/, ""));
  return { title: "It had to stop", line: join(words, nothing), tone: "warn" };
}

// ---------------------------------------------------------------- what to know before the next one

/** What changes what somebody does next, and stands in for where the telescope is. */
function lesson(f: Facts, run: ImagingRun): string | undefined {
  const all = refused(run.subs.dropped);
  const soft = all.find(([why]) => why === "soft")?.[1] ?? 0;
  const photos = run.subs.stacked + all.reduce((sum, [, n]) => sum + n, 0);
  // Focused since, on whichever phone, nothing is left to be done about that.
  const since = f.imaging?.focus?.record?.tonight?.at ?? 0;
  if (soft > photos / 10 && since < (run.ended?.at ?? Infinity))
    return `${soft} ${soft > 1 ? "were" : "was"} soft: focus before the next one.`;
  const short = stackOf(f)?.shortened;
  if (short != null) return `${Number(short.taken_s.toFixed(2))} s each, or the corners would smear.`;
  const turned = turnedBy(f);
  return turned != null ? `Its flats no longer fit: the camera has turned ${degrees(turned)} since.` : undefined;
}

/** Where the telescope is now, as far as the end itself does not say it. */
function where(f: Facts, run: ImagingRun): string | undefined {
  const { at, reason } = run.ended!;
  // That it was sent to something else, or let go of its target, is why that one ended.
  const left = reason === "moved" || reason === "let go";
  if (left && following(f)) return undefined;
  return left || reason === "sun_up" ? cap(sunrise(f, at), f.now) : stands(f, at);
}

/** Following stops and the cooler goes off: what somebody does who is done for tonight. */
const close = (f: Facts): Act[] =>
  camera(f) && (following(f) || chilliness(f) != null) ? [{ deed: "night.close", label: "End the night" }] : [];

/** The end of a photograph that somebody has begun by itself. One of a night's list goes on to the next. */
export function doneView(f: Facts, run: ImagingRun): View {
  const name = runName(f, run);
  const { stacked: got } = run.subs;
  const { at, reason, saved } = run.ended!;
  const stack = stackOf(f);
  const other: Act = { deed: "go.choose", label: "Next target" };
  // It begins a new picture. Nothing is added to the one that has ended.
  const again = (label: string): Act => ({ deed: "run.start", label });
  // Before another one there is a look at how it is framed, and at how long it is to be.
  const another: Act = { deed: "go.aim", label: "Shoot again" };
  // A panel belongs to its mosaic, and by itself it is of no use to anybody.
  const panel = isPanel(f, run);
  if (f.closed != null && f.closed > at && !following(f))
    return {
      title: "It stands still",
      line: join(warm(f) && "The cooler is off.", cap(sunrise(f, at), f.now)),
      tone: "plain",
      main: other,
      more: panel || got === 0 ? [] : [another],
    };
  if (got > 0 && (!saved || stack?.save_error != null))
    return {
      title: `The picture of ${name} couldn't be saved`,
      line: `${got > 1 ? `Its ${count(got, "photo")} are all` : "Its one photo is"} there, in ${run.folder?.split("/").at(-1) ?? "its folder"}. Is the disk full?`,
      tone: "warn",
      main: other,
      more: panel ? [] : [again(`Photograph ${name} again`)],
    };
  const kept = got > 0 && `${[count(got, "photo"), light(stack)].filter(Boolean).join(", ")}.`;
  const its: Over | null = run.bare != null ? plainEnd(run) : aloneEnd(f, run);
  const { first, also, ...e } = its ?? ending(f, run, name, kept);
  // One that takes care of itself says where it has left the telescope, whatever else there is to say.
  const left = leftAt(f);
  const sets = lacking(f, reason === "sun_up");
  if (e.tone !== "warn" && got > 0)
    return {
      ...e,
      line: join(e.line, left.line ?? lesson(f, run) ?? where(f, run)),
      tone: left.failed ? "warn" : e.tone,
      main: other,
      more: [...(panel ? [] : [another]), ...(sets.length > 0 ? sets : close(f))],
    };
  const line = join(e.line, left.line);
  // Whoever has nothing to show for it, or was broken off, is not done with it.
  if (panel) return { ...e, line, main: first ?? other, more: [...(also ? [also] : []), ...(first ? [other] : [])] };
  const once = again(got === 0 ? "Try again" : `Photograph ${name} again`);
  const acts = [...(first != null ? [first] : []), ...(first?.deed === "run.longer" ? [] : [once])];
  return {
    ...e,
    line,
    tone: left.failed ? "warn" : e.tone,
    main: acts[0],
    more: [...(also ? [also] : []), ...acts.slice(1), other],
  };
}

// ---------------------------------------------------------------- what stays on show

/** The stack's own picture, once there is one. The console gives it a new number each time it is drawn again. */
export const pictureOf = (stack: StackView | null | undefined): string | null =>
  stack?.preview != null ? `${stack.preview}&of=${encodeURIComponent(stack.id)}` : null;

/** Whose the console's last picture is. It says so nowhere, and by the time it is wanted another photograph is on. */
export interface Whose {
  /** The stack it is. */
  of: string;
  /** The photograph that it came of, as the console last spoke of that. */
  run: ImagingRun | null;
  /** What it is a picture of, as the page says it. */
  name: string;
}
const label = (name: string) => name.replaceAll(/[^A-Za-z0-9]/g, "-");
export function whosePicture(before: Whose | null | undefined, f: Facts): Whose | null {
  const { run, stack } = f.imaging ?? {};
  if (stack == null) return null;
  if (run != null && stackOf(f) != null) {
    const name = runName(f, run);
    const same = before?.of === stack.id && before.run === run && before.name === name;
    return same ? before : { of: stack.id, run, name };
  }
  if (before?.of === stack.id) return before;
  // The page was opened since. Its folder's name ends in the target's.
  const item = f.plan?.items.find(({ name }) => stack.id.endsWith(`Z-${label(name)}`));
  return item != null ? { of: stack.id, run: null, name: listName(item.name) } : null;
}
/** Longer ago than this, in seconds, a picture was finished before the list that is on now had anything to do with it. */
const LATELY_S = 30 * 60;
/**
 * The finished picture that a later photograph's photo has taken the place of, by its stack. A photo has its start only
 * once it has arrived, and the next one has none while it is exposed, so this has to be remembered.
 */
export function passedPicture(before: string | null | undefined, f: Facts): string | null {
  const { stack, run, frame } = f.imaging ?? {};
  // A stack ends a moment before its run does, and then the frame is still one of its own.
  if (stack?.state === "ended" && stackOf(f) == null && run != null && run.state !== "ended" && frame?.preview != null)
    if ((frame.start ?? 0) > run.started_at) return stack.id;
  return before ?? null;
}
/**
 * The picture a night's list has just finished, while it goes on to its next target. It stays until that one's first photo
 * is in: a minute or two with nothing better to look at. `held`: only held up by hand, and there may be more to come.
 */
export function justFinished(f: Facts): { url: string; name: string; run: string | null; held: boolean } | null {
  const { stack, run, frame } = f.imaging ?? {};
  const url = pictureOf(stack);
  if (planning(f)?.state !== "running" || stack?.state !== "ended" || url == null) return null;
  if (f.whose?.of !== stack.id || f.passed === stack.id) return null;
  const { ended } = f.whose.run ?? {};
  if (ended != null && f.now - ended.at > LATELY_S) return null;
  // The camera's last photo is of the one before for just as long.
  if (run != null && run.state !== "ended" && frame?.preview != null && (frame.start ?? 0) > run.started_at)
    return null;
  return { url, name: f.whose.name, run: f.whose.run?.id ?? null, held: ended?.reason === "stopped" };
}
