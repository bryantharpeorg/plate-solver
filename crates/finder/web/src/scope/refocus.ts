// Focusing the camera: how it is begun, begun again with photos of another length, and let go of, and what a photograph
// is told that can't judge its focus. The rules for that are in faint.ts, lastlook.ts and pause.ts. Here they are
// carried out.
import {
  ApiError,
  deleteImagingFocus,
  postImagingFocus,
  postImagingRunContinue,
  type ImagingRun,
  type ImagingView,
} from "../api";
import { asSet, change, getNight, keepSharp, setNight, subscribe } from "./console";
import { betterLength, lengthOf, LONG_MS, SHORT_MS, UNSEARCHED, type Retry } from "./faint";
import { reached } from "./glow";
import { focusing, focusView, holding, resuming, running } from "./guide";
import { overField, type Look } from "./lastlook";
import { checksFirst, due, isOurs, LIST, SHOT } from "./pause";
import { getPlace, remember, remembered } from "./place";

/** What this phone keeps: which focusing it began, and when stars were last found only in longer photos. */
const [BEGUN, FAINT] = ["finder.focusing", "finder.faint"];

const shown = (view: ImagingView) => ({ imaging: asSet(view) });
const aidOf = () => getNight().imaging?.focus?.aid;
const nap = (ms: number) => new Promise((then) => setTimeout(then, ms));

/** Another page was quicker. Then it is on, and that is what was wanted. */
const isOn = (error: unknown) => error instanceof ApiError && /already running/.test(error.message);

/** Begin, with photos as long as worked last. */
export const beginFocus = () =>
  begin(lengthOf(getNight(), remembered(FAINT))).catch((error: unknown) => {
    if (!isOn(error)) throw error;
  });

const begin = (exposure_ms: number) =>
  change(
    () => postImagingFocus({ star: true, ...(exposure_ms !== SHORT_MS && { exposure_ms }) }),
    (view) => {
      remember(BEGUN, view.focus?.aid?.since ?? 0);
      return shown(view);
    },
  );

/** This page beginning it again. */
let again: Promise<unknown> = Promise.resolve();
/** The last photo that led to that. The next try is for another one. */
let tried = 0;
/** This long after that the first of the next photos has come, or none will. */
const TRY_S = 30;

/** Until the console is done looking over the whole field. */
const lookedOver = () =>
  new Promise<void>((done) => {
    const off = subscribe(() => {
      if (overField(getNight())) return;
      off();
      done();
    });
  });

/** Let go of the camera's focuser. From a star it takes one more look over the whole field, and is done after that. */
export async function endFocus() {
  const of = aidOf()?.since;
  if (of == null) return;
  if (focusView(getNight()).tone === "good") keepSharp(of);
  const look = { ...(getNight().look ?? { of, from: getNight().now }), here: true, ...(list != null && { on: true }) };
  setNight({ look: look as Look, retry: null });
  try {
    // An order to begin again that is on its way would get there last.
    await Promise.race([again, nap(2000)]);
    // It may be at it already, for somebody else. Told once more it would leave it, and keep nothing of this focus.
    if (overField(getNight())) await lookedOver();
    else await change(deleteImagingFocus, shown);
  } finally {
    // Without an answer it may be at it all the same.
    if (!overField(getNight())) setNight({ look: null });
  }
}

/**
 * End it without a last look. A star is not let go of without one, for that is what somebody wants who is done. Told once
 * more while it is at it, the console leaves it.
 */
async function breakOff(wanted: () => boolean) {
  let ended = false;
  // Where only the answer is lost it has ended all the same.
  const tell = () => change(deleteImagingFocus, shown).catch(() => {});
  const told: Promise<unknown>[] = [tell().then(() => (ended = true))];
  for (;;) {
    await Promise.race([told[0], nap(1000)]);
    if (ended || !wanted()) break;
    told.push(tell());
  }
  // One that came late would end the next one.
  await Promise.all(told);
}

/** Ending and beginning again is one deed. Whoever stops it meanwhile has stopped it. */
async function beginAgain(of: number, ms: number) {
  const retry: Retry = { of, ms, until: getNight().now + TRY_S };
  // A phone that fell asleep over it begins nothing when it wakes.
  const wanted = () => getNight().retry === retry && getNight().now < retry.until && !document.hidden;
  setNight({ retry });
  await breakOff(wanted);
  while (wanted())
    try {
      return await begin(ms);
    } catch (error) {
      if (isOn(error)) break;
      await nap(1000);
    }
  if (getNight().retry === retry) setNight({ retry: null });
}

/** Where the focusing is to begin as soon as the telescope is there, what begins it, and until when that is wanted. */
let there: { place: string; begin: () => void; until: number } | null = null;
/** Longer than any move takes. A phone that nobody has looked at since then begins nothing when it wakes. */
const MOVE_S = 300;

/** Focus where the telescope has just been sent to. */
export function focusThere(begin: () => void) {
  const { session, now } = getNight();
  if (session?.target != null) there = { place: session.target.id, begin, until: now + MOVE_S };
}

/** It may be there by now. */
function getThere() {
  const n = getNight();
  if (there == null) return;
  const { place, begin, until } = there;
  const at = n.now < until ? reached(n.session, place) : "never";
  if (at === "soon") return;
  there = null;
  // Whoever has gone on to another step meanwhile is not called back, and a focusing that is on already stays.
  const { stage } = getPlace();
  if (at === "now" && (stage == null || stage === "focus") && focusing(n, false) == null) begin();
}

/** The night's list goes on once the focuser has been let go of: what has it do that, and until when that is wanted. */
let list: { on: () => boolean; until: number } | null = null;
/** Whoever has put the phone away by then finds it going on when they look at it again. An hour later they would not. */
const WANTED_S = 600;
export const goesAfter = (on: () => boolean) => void (list = { on, until: getNight().now + WANTED_S });
/** It has gone on, or Stop was for that too. */
export function gone() {
  list = null;
  const { look } = getNight();
  if (look?.on) setNight({ look: { ...look, on: undefined } });
}

/** The camera may be free by now, and the page may have been without the console when it became so. */
function getGoing() {
  const n = getNight();
  if (list == null || !n.online || focusing(n, false) != null) return;
  if (n.now > list.until || !resuming(n) || list.on()) list = null;
}

/** What this phone has begun, as it is kept in mind: the page answers for that and for nothing else. */
export function shotBegun(view: ImagingView) {
  remember(SHOT, view.run?.started_at ?? 0);
  return shown(view);
}
export const listBegun = () => remember(LIST, getNight().now);
/** It was asked for on this phone, by itself or in a list. */
export const begunHere = (run: ImagingRun) => {
  const { plan, alone } = getNight();
  return isOurs(run, plan ?? alone, { shot: remembered(SHOT), list: remembered(LIST) });
};

/**
 * Tell a photograph that waits for its focus to go on, or to check it once more. It lets go of the focuser a moment
 * before it says what it does next.
 */
export async function goOn(anyway: boolean) {
  const answered = running(getNight())?.pause_ends_at ?? 0;
  await change(
    () => postImagingRunContinue(anyway),
    (view) => ({ ...shown(view), carriedOn: true, answered }),
  );
}

/** Somebody is about to see to the focus, and the page keeps its answer to itself. */
export function seeToIt() {
  const { goesOn } = getNight();
  if (goesOn != null) setNight({ goesOn: { ...goesOn, why: null } });
}

/** Since when the step Focus is on the screen because somebody has gone there, by the console's clock. */
let came: number | null = null;
let answering = false;
/**
 * Give the page's own answer when it is time for it, unless somebody has the star in front of them. Before a list goes on
 * over whoever is turning, that is to check it once more.
 */
async function answer() {
  const [n, anyway] = [getNight(), due(getNight(), came)];
  if (answering || !(anyway || checksFirst(n))) return;
  answering = true;
  // Without a word from the console it is said again. Where somebody else was quicker there is nothing left to say.
  await goOn(anyway).catch(() => nap(anyway ? 5000 : 1000));
  answering = false;
}

/** The last focusing that had a star, by when it began. */
let found = 0;

/** What the page does about the focus by itself. Only the phone that began it gives it photos of another length. */
function tend() {
  came = getPlace().stage === "focus" ? (came ?? getNight().now) : null;
  if (!document.hidden) {
    getThere();
    getGoing();
    void answer();
  }
  const n = getNight();
  const { search = UNSEARCHED, retry, look } = n;
  const aid = aidOf();
  if (aid?.star?.px != null && aid.since !== found) {
    found = aid.since;
    remember(FAINT, aid.exposure_ms < LONG_MS ? 0 : n.now);
  }
  if (document.hidden || !n.online || retry != null || look != null || search.frame === tried) return;
  const ms = betterLength(search, aid, holding(n));
  if (ms == null || remembered(BEGUN) !== aid!.since) return;
  tried = search.frame;
  again = beginAgain(aid!.since, ms);
}
export function tendFocus(): () => void {
  const off = subscribe(tend);
  return () => void off();
}
