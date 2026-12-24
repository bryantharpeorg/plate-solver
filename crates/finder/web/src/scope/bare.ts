// A plain stack: photos from where the telescope stands, laid on one another as they come in, without a look at the
// focus or the aim first. The console says neither what one is of nor when it is to end, and left alone it goes on for
// ever. So the phone that begins it keeps both, and gives it the shape of a photograph for the rest of the page. What
// has to be done for it, and when, is said here too. Pure, like the guide.
import type { ImagingRun, ImagingView, StackView } from "../api";
import { exactly, SPOT } from "./framing";
import { holding, LONGEST_S, moving, type Act, type Facts, type View } from "./guide";
import { begunAt } from "./photographed";
import { underfoot } from "./position";
import { capital, count, sentence, span } from "./words";

/** Up to this long a photograph is one, where the telescope is on its target already. A longer one looks before it starts. */
export const PLAIN_S = 300;

/** Why this phone has ended one. */
export type Why = "time" | "hand" | "moved" | "let go";

/** What the phone keeps of the last one, whoever has begun it. */
export interface Bare {
  /** The console's name for it, or null while the telescope is still settling and it has not begun. */
  id: string | null;
  /** When it was asked for, or first seen. */
  at: number;
  of: ImagingRun["target"];
  /** What was followed then, as `followed` tells it. */
  on: string | null;
  /** How long it is to go on. Only the phone that has begun it knows, and only that one sees to it. */
  seconds?: number;
  /** How many photos it was asked for with. */
  sent?: number;
  why?: Why;
  /** The console has said that it is over. */
  over?: true;
}

// ---------------------------------------------------------------- what it is of

/** What the telescope holds on to, if anything. One bare place is not another, and a push takes it away from either. */
export function followed(f: Facts): string | null {
  const { track } = f.session ?? {};
  const to = holding(f) && track?.push == null ? track?.target : undefined;
  if (to == null) return null;
  return to.id === "here" ? `here ${to.ra_deg.toFixed(2)} ${to.dec_deg.toFixed(2)}` : to.id;
}

/** It holds on to the chosen target, or to this one, as it is framed, and stands there. */
export const standsOn = (f: Facts, target?: string | null) => {
  const { track, target: chosen } = f.session ?? {};
  if (followed(f) == null || moving(f)) return false;
  return exactly(track!.target!) === (target ?? (chosen != null ? exactly(chosen) : null));
};

/** What one that begins now is of. */
export function ofNow(f: Facts): Pick<Bare, "of" | "on"> {
  const { target, track, pointing } = f.session ?? {};
  const on = followed(f);
  const to = on != null ? track?.target : undefined;
  if (to != null && to.id !== "here")
    return { on, of: { id: to.id, name: exactly(to), ra_deg: to.ra_deg, dec_deg: to.dec_deg } };
  const at = to ?? pointing;
  // It goes by the chosen target's number all the same: that is how the page knows that nobody has gone on since.
  return { on, of: { id: target?.id ?? "here", name: SPOT, ra_deg: at?.ra_deg ?? 0, dec_deg: at?.dec_deg ?? 0 } };
}

/** A name as the console writes it into the name of a folder. */
const inFolder = (name: string) => name.replace(/[^A-Za-z0-9]/g, "-");

/** What one was of that this phone has not seen going on: the console names it for the target that was chosen then. */
function called({ id, reference }: StackView, f: Facts): ImagingRun["target"] {
  const { target } = f.session ?? {};
  const name = /^[\dT-]+Z-(.+)$/.exec(id)?.[1];
  const at = { ra_deg: reference?.ra_deg ?? 0, dec_deg: reference?.dec_deg ?? 0 };
  if (name == null) return { id: target?.id ?? "here", name: SPOT, ...at };
  if (target != null && name === inFolder(exactly(target))) return { id: target.id, name: exactly(target), ...at };
  const words = name.replaceAll("-", " ");
  return { id: words, name: words, ...at };
}

// ---------------------------------------------------------------- the shape of a photograph

/** The console's own last photograph, also while a plain stack or a list of one is shown in the place of that. */
export const ownRun = (v: ImagingView) => (v.run?.bare != null || v.run?.alone != null ? v.ran : v.run);

/** The last stack, if it is a plain one and there has been no photograph since. */
function plain(v: ImagingView): StackView | null {
  const [stack, run] = [v.stack, ownRun(v)];
  if (stack == null || run == null) return stack ?? null;
  const its = run.folder?.split("/").at(-1) === stack.id;
  return run.state !== "ended" || its || run.started_at > stack.started_at ? null : stack;
}

/** What is kept of it, once one more answer has come. */
export function noted(v: ImagingView, note: Bare | null, f: Facts): Bare | null {
  const stack = plain(v);
  if (stack?.state === "ended" && stack.id === note?.id && !note.over) return { ...note, over: true };
  // Until the first word from the telescope nobody knows what it follows.
  if (stack == null || stack.id === note?.id || f.session == null) return note;
  if (note != null && note.id == null) {
    // It has begun. Where the answer was lost on the way, this is how that is known.
    if (stack.started_at > note.at - 1 && note.sent != null && note.sent === stack.options.subs)
      return { ...note, id: stack.id };
    // The last one, which was over before this was asked for.
    if (stack.state === "ended") return note;
  }
  const now = stack.state === "stacking" ? ofNow(f) : { on: null, of: called(stack, f) };
  return { id: stack.id, at: f.now, ...now };
}

/** The console's word for how it ended, or this phone's where it has ended it, as a photograph would have it. */
function reason({ ended_reason, stacked }: StackView, why: Why | undefined): string {
  if (ended_reason === "camera") return "camera_failed";
  if (ended_reason === "count") return "count_limit";
  if (why === "time") return stacked > 0 ? "duration_limit" : "subs_failing";
  return why === "hand" ? "stopped" : (why ?? "elsewhere");
}

function shape(v: ImagingView, note: Bare | null, f: Facts): ImagingRun | null {
  const run = ownRun(v);
  if (run != null && run.state !== "ended") return null;
  const its = { by: "page" as const, message: "", subs: { stacked: 0, dropped: {} } };
  if (note != null && note.id == null)
    return {
      ...its,
      id: "",
      state: "tracking",
      target: note.of,
      started_at: note.at,
      elapsed_s: f.now - note.at,
      settings: { subs: null, duration_s: note.seconds ?? PLAIN_S, keep_subs: true },
      bare: { on: note.on },
    };
  const stack = plain(v);
  if (stack == null) return null;
  const mine = note?.id === stack.id ? note : null;
  const over = stack.state === "ended";
  const took = (stack.ended_at ?? f.now) - stack.started_at;
  const { subs } = stack.options;
  // One that somebody else has begun was asked for in photos.
  const asked =
    subs != null ? lasts(subs, (stack.reference?.exposure_ms ?? v.settings?.exposure_ms ?? 1000) / 1000) : took;
  const passing = f.session?.track?.state === "keyhole_wait";
  return {
    ...its,
    id: stack.id,
    folder: `runs/${stack.id}`,
    state: over ? "ended" : stack.paused != null || passing ? "paused_by_tracker" : "stacking",
    target: mine?.of ?? called(stack, f),
    started_at: stack.started_at,
    elapsed_s: took,
    stacking_since: stack.started_at,
    ...(mine?.seconds != null && { limit_at: stack.started_at + mine.seconds }),
    settings: {
      // By the clock where its end is known. Anybody else goes by how many photos it was asked for with.
      subs: mine?.seconds != null ? null : (stack.options.subs ?? null),
      duration_s: mine?.seconds ?? (over ? asked : LONGEST_S),
      keep_subs: true,
    },
    subs: { stacked: stack.stacked, dropped: { ...stack.dropped } },
    ...(over && {
      ended: {
        reason: reason(stack, mine?.why),
        at: stack.ended_at ?? f.now,
        message: "",
        saved: stack.stacked > 0 && stack.save_error == null,
        track_on: holding(f),
      },
    }),
    bare: { on: mine?.on ?? null },
  };
}

/**
 * One that the telescope's computer went down in the middle of. Of a photograph the console tells that afterwards, and of
 * a plain stack it knows nothing any more. The phone that has begun it does, and its photos are on the disk just the same.
 */
export function cutDown(v: ImagingView, note: Bare | null): (Bare & { folder: string }) | null {
  if (note?.id == null || note.seconds == null || note.why != null || note.over || v.stack != null) return null;
  const later = begunAt(v.unfinished_run ?? "") > begunAt(note.id);
  return ownRun(v) != null || later ? null : { ...note, folder: `runs/${note.id}` };
}

/** The answer as the rest of the page is to have it. */
export function withPlain(v: ImagingView, note: Bare | null, f: Facts): ImagingView {
  const own = ownRun(v);
  const run = shape(v, note, f);
  if (run != null) return { ...v, run, ran: own };
  const cut = cutDown(v, note);
  if (cut != null) return { ...v, run: own, ran: undefined, unfinished_run: cut.folder };
  return v.run === own ? v : { ...v, run: own, ran: undefined };
}

// ---------------------------------------------------------------- what it needs

/** It stands still on what it follows. All photos are laid on the first one, so that has to be a good one. */
export function steady(f: Facts): boolean {
  const { track } = f.session ?? {};
  return track?.state === "tracking" && track.push == null && (track.readout?.distance_arcsec ?? Infinity) < 10;
}
/** So long that may take. After twice that this phone was asleep, and nobody wants it to begin any more. */
const SETTLE_S = 60;

/** Somebody has sent or pushed the telescope away from what it was on when this began, or has let go of it. */
export function adrift(f: Facts, on: string | null): "moved" | "let go" | null {
  const { track } = f.session ?? {};
  if (moving(f) || track?.push != null || (track?.wanted === true && on != null && followed(f) !== on)) return "moved";
  // By itself it lets go for a reason. Then the photos wait, and the page says why.
  return track?.wanted !== true && (track?.ended_reason ?? "stopped") === "stopped" ? "let go" : null;
}

/** With so many photos it ends by itself, also when this phone has fallen asleep: one takes two seconds more than its length. */
export const photosIn = (seconds: number, length_s: number) => Math.max(1, Math.floor(seconds / (length_s + 2)));
/** And so long it takes for so many, to the minute it was asked for with. */
const lasts = (photos: number, length_s: number) => Math.max(60, Math.round((photos * (length_s + 2)) / 60) * 60);

export type Care = { what: "begin" } | { what: "forget" } | { what: "more"; subs: number } | { what: "end"; why: Why };

/** What this phone has to do now for the one that it has begun. */
export function careFor(f: Facts, note: Bare | null): Care | null {
  if (note?.seconds == null || f.session == null || f.imaging == null) return null;
  const { run, stack } = f.imaging;
  const off = adrift(f, note.on);
  if (note.id == null) {
    const waited = f.now - note.at;
    if (run?.bare == null || off != null || waited > 2 * SETTLE_S) return { what: "forget" };
    return steady(f) || waited > SETTLE_S ? { what: "begin" } : null;
  }
  if (stack == null || run?.id !== note.id || run.state === "ended") return null;
  // Told once and not heard, it is told again.
  const why = note.why ?? off;
  if (why != null) return { what: "end", why };
  const left = stack.started_at + note.seconds - f.now;
  if (left <= 0) return { what: "end", why: "time" };
  // The photos come faster than that number was meant for, and would be all there long before the time is up.
  const each = (f.now - stack.started_at) / stack.stacked;
  const early = left - ((stack.options.subs ?? Infinity) - stack.stacked) * each;
  return stack.stacked > 2 && early > 10
    ? { what: "more", subs: Math.ceil(stack.stacked + (1.05 * left) / each) }
    : null;
}

// ---------------------------------------------------------------- what is said of it

/** How many photos a stack had when that last changed, as far as this phone has seen, and when that was. */
export interface Grown {
  of: string;
  stacked: number;
  at: number;
}
export function grown(before: Grown | null | undefined, v: ImagingView, now: number): Grown | null {
  const { stack } = v;
  if (stack?.state !== "stacking") return null;
  if (before?.of === stack.id && before.stacked === stack.stacked) return before;
  return { of: stack.id, stacked: stack.stacked, at: stack.stacked === 0 ? stack.started_at : now };
}
/** So long without one that can be used is no accident, unless each of them takes long itself. */
const NOTHING_S = 120;

/** What is said while it goes on, where that is other than of any photograph. `left` is how long it still has. */
export function whilePlain(f: Facts, run: ImagingRun, left: string | null, end: Act): View | null {
  const { stack, settings } = f.imaging ?? {};
  const title = left ?? "Photographing here";
  const since = f.grown?.of === run.id ? f.grown.at : f.now;
  if (f.now - since > Math.max(NOTHING_S, (3 * (settings?.exposure_ms ?? 0)) / 1000)) {
    const off = adrift(f, run.bare?.on ?? null);
    const why =
      off === "moved"
        ? "the telescope has moved"
        : holding(f)
          ? "too few stars, or a cloud"
          : "the telescope no longer follows";
    const main: Act = { deed: "run.end", label: "End it" };
    return { title, line: `Nothing can be used: ${why}.`, tone: "warn", main, more: [] };
  }
  if (left != null) return null;
  // Somebody has begun it in the chat and said nothing of an end. So the page does not end it either.
  if (!holding(f))
    return { title, line: "It goes on, but the telescope no longer follows.", tone: "warn", more: [end] };
  const got = run.subs.stacked;
  const so = got > 0 ? `${count(got, "photo")}, ${span(stack?.exposure_s ?? 0)} of light` : "Taking the first photo";
  return { title, line: `${so}. It goes on until you end it.`, tone: "good", more: [end] };
}

/** How it ended, where a photograph has no words for that. */
export function plainEnd({ target, subs, ended }: ImagingRun): Pick<View, "title" | "line" | "tone"> | null {
  const [name, got] = [underfoot(target.name), subs.stacked];
  const kept =
    got > 0 && ended?.saved ? `${count(got, "photo")} ${got > 1 ? "are" : "is"} saved.` : "Nothing was saved.";
  switch (ended?.reason) {
    case "moved":
      return { title: `${capital(name)} ended when the telescope moved`, line: kept, tone: "plain" };
    case "let go":
      return { title: `${capital(name)} ended`, line: `The telescope stopped following. ${kept}`, tone: "plain" };
    case "elsewhere":
      return got > 0 && ended.saved ? null : { title: `${capital(name)} was ended`, line: kept, tone: "plain" };
  }
  return null;
}

/** The same in one sentence, for whoever is at something else by then. */
export const inPassing = (end: Pick<View, "title" | "line">) => sentence(`${end.title}. ${end.line ?? ""}`);
