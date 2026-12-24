// A photograph that can't judge its own focus. The console stops it there, waits a quarter of an hour for somebody to
// say what to do, and then ends it with nothing. Mostly the answer is plain: the camera was focused tonight, the sky is
// clear, and there are only too few stars to measure, or a bright nebula's glow makes them look wide. Then the page
// that began the photograph gives the answer, and nobody who has walked off comes back to nothing.
import type { FocusStar, ImagingRun, ImagingView, PlanView } from "../api";
import type { Facts } from "./guide";
import { glows } from "./sky/sights";
import { shownOf, type Widths } from "./width";
import { clock, onNight, span } from "./words";

/** The console waits this long in seconds, and the page as long as somebody who stands there needs to say otherwise. */
const [WAITS_S, SAYS_S] = [900, 10];
/** A list of the night's goes on with the focus as it is once there is no more left of that than this. */
const LIST_GOES_ON_S = 600;
/** One night. */
const NIGHT_S = 12 * 3600;

/** With this many stars in the finder there is no cloud. The number swings, and from then on half of them will do. */
const [CLEAR, STILL_CLEAR] = [10, 5];
/** Up to this much wider than they are is what a nebula's glow makes stars look. More than that is the focus. */
const GLOW = 1.6;
/** The air doesn't change a star's width by this much. A hand on the focuser does. */
const TURNED = 1.4;

/** Why the focus can't be judged although it is good: few stars, or the glow behind them. */
export type Doubt = "few" | "glow";

/** The page's own answer to a photograph that has stopped for its focus. */
export interface GoesOn {
  run: string;
  /** When the pause would end. The next one is another pause. */
  pause: number;
  /** Null once somebody sees to the focus after all. */
  why: Doubt | null;
  /** When the answer is given. */
  at: number;
}

/** What this phone has begun, by when that was: a photograph, and a list for the night. They are kept by these names. */
export interface Begun {
  shot: number;
  list: number;
}
export const [SHOT, LIST] = ["finder.shot", "finder.tonight"];

/** It was begun on this phone, or is one of a list that was. The console begins those one after the other. */
export function isOurs(run: ImagingRun, plan: PlanView | null | undefined, { shot, list }: Begun): boolean {
  if (run.by === "page") return run.started_at === shot;
  return run.by === "plan" && plan?.by === "page" && run.started_at >= list && run.started_at - list < NIGHT_S;
}

/** Nobody has to answer: a list goes on with the focus as it is, also a list of one. */
const byItself = (run: ImagingRun) => run.by === "plan" || run.alone != null;

/** The stars look wide, but no wider than the glow of the target makes them. */
export function inItsGlow({ focus }: ImagingRun, target: string): boolean {
  const { verdict, reading, record } = focus ?? {};
  return verdict === "clearly_out" && glows(target) && reading != null && record != null && reading <= GLOW * record;
}

/** The camera or the mount failed it. Then nothing is known of the stars. */
const brokeOff = (run: ImagingRun) => /^The focus check did not finish/.test(run.message);
/** The finder camera has hardly any stars either. */
const clouded = (f: Facts, enough = CLEAR) => (f.session?.node?.stars ?? 0) < enough;

function doubt(f: Facts, view: ImagingView, target: string, enough: number): Doubt | null {
  const run = view.run!;
  if (view.focus?.record?.tonight == null || clouded(f, enough)) return null;
  if (run.focus?.verdict === "unmeasurable") return brokeOff(run) ? null : "few";
  return inItsGlow(run, target) ? "glow" : null;
}

/** Somebody has turned the focuser since it stopped, on whichever phone. Whoever is at that is not to be cut short. */
function turned(star: FocusStar | undefined, own: Widths | undefined): boolean {
  const widths = star != null ? shownOf(star, own).filter((v): v is number => v != null) : [];
  return Math.max(...widths) > TURNED * Math.min(...widths);
}

/** What the page will answer after one more word of the console's. Null where somebody has to say, or another phone. */
export function goesOn(f: Facts, view: ImagingView, target: string, begun: Begun): GoesOn | null {
  const [run, was] = [view.run, f.goesOn ?? null];
  if (run == null || !isOurs(run, f.plan ?? f.alone, begun)) return null;
  const mine = was?.run === run.id ? was : null;
  // That it went on is worth a word until the first of its photos.
  if (run.state === "solving" || run.state === "centring") return mine;
  if (run.state !== "focus_pause") return null;
  // It has its answer, and is putting the focuser down.
  if (run.pause_ends_at == null) return mine;
  const [pause, now] = [run.pause_ends_at, mine?.pause === run.pause_ends_at ? mine : null];
  if (now != null && now.why == null) return now;
  if (turned(view.focus?.aid?.star, f.widths)) return { run: run.id, pause, why: null, at: 0 };
  const why = doubt(f, view, target, now != null ? STILL_CLEAR : CLEAR);
  if (why == null) return null;
  // A phone that comes out of a pocket late has nobody to wait for. One that has been asking meanwhile has.
  const asked = f.imaging?.run?.pause_ends_at === pause;
  return { run: run.id, pause, why, at: now?.at ?? (asked ? f.now : pause - WAITS_S) + SAYS_S };
}

/**
 * It is time to give it. A cloud may have come while the phone was asleep. Whoever has come for the star since it stopped,
 * by when that was, has the say. Whoever had the step Focus on the screen before that was only looking.
 */
export const due = (f: Facts, came: number | null = null) =>
  f.goesOn?.why != null &&
  f.now >= f.goesOn.at &&
  (came == null || came < f.goesOn.at - SAYS_S) &&
  f.imaging?.run?.state === "focus_pause" &&
  !f.carriedOn &&
  !clouded(f, STILL_CLEAR);

/** So long before a list goes on by itself, in seconds, the focus can still be checked instead. */
const LAST_S = 8;
/**
 * A list is about to go on, and somebody has been at the focuser since it stopped. With a look at what has come of that
 * it doesn't go on in the middle of a turn: while the stars are out it stops once more.
 */
export function checksFirst(f: Facts): boolean {
  const run = f.imaging?.run;
  if (run?.state !== "focus_pause" || run.pause_ends_at == null || f.carriedOn === true || !byItself(run)) return false;
  const left = run.pause_ends_at - LIST_GOES_ON_S - f.now;
  // With nothing to measure it by it would only stop.
  const blind = run.focus?.verdict === "no_record";
  return left > 0 && left <= LAST_S && !blind && turned(f.imaging?.focus?.aid?.star, f.widths);
}

export const whyItGoesOn = (why: Doubt, target: string) =>
  `${why === "few" ? "Too few stars to check the focus." : `${target}'s glow makes its stars look wide.`} It goes on.`;

/** How long it waits for whoever is at the focuser, or until it goes on by itself. */
export function waits(run: ImagingRun, target: string, now: number): string | undefined {
  if (run.pause_ends_at == null) return undefined;
  const left = run.pause_ends_at - now;
  if (!byItself(run)) return `${target} waits ${span(left)} more.`;
  const its = run.by === "plan" ? "The night" : target;
  return left > LIST_GOES_ON_S ? `${its} goes on in ${span(left - LIST_GOES_ON_S)}.` : undefined;
}

/**
 * What it asks, and until when: why it has stopped, and what is known of its stars. `wide` is how the page says a width,
 * and `target` what the photograph is of.
 */
export function asks(f: Facts, run: ImagingRun, target: string, wide: (width: number) => string) {
  const { verdict } = run.focus ?? {};
  const until =
    !byItself(run) && run.pause_ends_at != null
      ? `It waits for you until ${clock(run.pause_ends_at)}.`
      : waits(run, target, f.now);
  const say = (title: string, line: string) => ({ title, line: until != null ? `${line} ${until}` : line });
  if (verdict === "clearly_out" || verdict === "slightly_soft")
    return say(
      inItsGlow(run, target) ? `${target}'s glow makes its stars look wide` : "The stars have gone soft",
      both(f, run, wide),
    );
  if (verdict !== "unmeasurable") return say("Focus not measured yet", "If the camera is sharp, go ahead.");
  if (brokeOff(run)) return say("The focus couldn't be checked", "If it was sharp before, go ahead.");
  return say(
    "Too few stars to judge the focus",
    clouded(f) ? "The finder has few too. Cloud or dew?" : "If it was sharp before, go ahead.",
  );
}

/** How wide the stars are, and how wide they were when the focus was good: tonight, or on the best of other nights. */
function both({ imaging, now }: Facts, run: ImagingRun, wide: (width: number) => string): string {
  const { tonight, earlier } = imaging?.focus?.record ?? {};
  const reading = run.focus?.reading;
  const is = reading != null ? wide(reading) : "Too wide to measure";
  const good = tonight ?? (earlier?.set_aside ? undefined : earlier);
  if (good == null) return `${is}.`;
  const was = reading != null ? wide(good.value).replace(" px", "") : wide(good.value);
  return `${is}, ${was} ${tonight != null ? "when you focused" : onNight(good.at, now)}.`;
}
