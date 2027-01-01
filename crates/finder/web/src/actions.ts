// What each button does. One thing at a time: while it runs the button shows it, and when
// the console refuses, its reason is put on the screen under the line that says what is going on.
import { useSyncExternalStore } from "react";
import {
  ApiError,
  deleteAccessory,
  deleteCalibration,
  deleteImagingAlign,
  deleteImagingRun,
  deleteImagingStack,
  deleteOverride,
  getCalibration,
  getImaging,
  getImagingPlan,
  planActive,
  postAccessoryUse,
  deleteImagingCollimation,
  postCalibrationDarks,
  postImagingCollimation,
  postCalibrationFlatDarks,
  postCalibrationFlats,
  postCableFree,
  postImagingAlign,
  postImagingFocusPick,
  postImagingPlanStart,
  postImagingPlanStop,
  postImagingRun,
  postImagingStack,
  postMotion,
  postNudge,
  postRecord,
  postRecordRaw,
  postSetupReset,
  postSetupStep,
  postStop,
  postTrack,
  putAccessory,
  putAccessoryHeat,
  putImagingPlan,
  putImagingPlanRestAtEnd,
  putImagingSettings,
  putImagingWholeSensor,
  putSetupKind,
  resetModel,
  setAim,
  type CalibrationSet,
  type Heat,
  type ImagingCalibration,
  type ImagingRun,
  type ImagingSettingsEdit,
  type ImagingView,
  type NudgeDirection,
  type NudgeStep,
  type ObservingSession,
  type PlanRequestItem,
  type PlanShare,
  type PlanView,
  type SessionKind,
  type StackStart,
  type Target,
} from "./api";
import { bound, centred, drop, free, holdOn, lands, look, resettled, sendAhead, settled, SHOT, until } from "./aiming";
import { asOne, savedBefore } from "./alone";
import {
  careFor,
  cutDown,
  followed,
  inPassing,
  ofNow,
  photosIn,
  PLAIN_S,
  plainEnd,
  standsOn,
  steady,
  type Why,
} from "./bare";
import {
  accessoriesOf,
  asSet,
  beginFinder,
  change,
  endFinder,
  finderAid,
  getNight,
  headFor,
  keepFocus,
  lastChange,
  noteClosed,
  noteCooler,
  noteResume,
  type Night,
  noteBare,
  planOf,
  setNight,
} from "./console";
import { allIn, asideFor, darkFor, flatFor, lastLength, PHOTOS, setBack, type Side } from "./darks";
import { beside, setHere } from "./each";
import { unheld } from "./eyepiece";
import { aligning, liningUp, whyNot } from "./finderline";
import { rememberDone } from "./finished";
import { byHand, chilliness, toCool, unheard } from "./gear";
import {
  asFramed,
  dragged as pulled,
  exactly,
  framed,
  framing,
  homeOf,
  itself,
  placeFor,
  toMiddle,
  writtenOut,
  type Named,
} from "./framing";
import { besideWhich, northOf } from "./glow";
import {
  atWork,
  broken,
  calledHere,
  camera,
  CARRY_ON,
  collimating,
  engaged,
  focusing,
  goingTo,
  held,
  holding,
  justEnded,
  knownAs,
  LONGEST_S,
  isPanel,
  moveView,
  moving,
  paused,
  planning,
  pushOnly,
  resuming,
  running,
  runName,
  step,
  stackOf,
  stageNow,
  taking,
  uncovered,
  wholeOf,
  type Deed,
} from "./guide";
import { overField } from "./lastlook";
import { finished, hadItsShare, LEAST_S } from "./mosaic";
import { begin, getPlace, visit } from "./place";
import { plainly, toConsole } from "./position";
import { inTheMiddle } from "./pushed";
import { FULL_SIZE } from "./recording";
import {
  beginFocus,
  begunHere,
  endFocus,
  focusThere,
  goesAfter,
  gone,
  goOn,
  listBegun,
  seeToIt,
  shotBegun,
} from "./refocus";
import { listOf, loss, unfinished, type Wanted } from "./several";
import { leftOn } from "./trouble";
import { MOON, moonFrom } from "./sky/moon";
import { close, getUi, open, setUi } from "./ui";
import { longer, loose, matchable, photoOn, spotOf, taken, type Dragged, onMoon } from "./viewfinder";
import { capital, clock, count, sentence, span, whenKept } from "./words";

/** A question that has to be answered before something is lost or the tube swings. */
export interface Question {
  title: string;
  line: string;
  yes: string;
  no: string;
  /** Another way to say yes. */
  also?: { label: string; go: () => unknown };
  /** What yes does. It runs its own deeds, so each shows as busy and can be refused. */
  go: () => unknown;
  /** Whether there is still anything to ask. A photograph can end by itself while someone makes up their mind. */
  open?: (n: Night) => boolean;
}

interface Doing {
  /** The deed under way, so its button can show it. */
  busy: string | null;
  /** The ways of the small steps that were asked for and are not made yet. */
  nudge: NudgeDirection[];
  /** What an order is waiting for, when that takes long enough to wonder. */
  note: string | null;
  /** Why the last one was refused, in the console's words. */
  refusal: string | null;
  /** That one is about the cables alone, which somebody who has looked can call free. */
  cable: boolean;
  /** Stop was pressed and the mount has not said that it stopped: what to do about it. */
  doubt: string | null;
  question: Question | null;
  /** How the camera is to be set that it has not been told yet. */
  wish: ImagingSettingsEdit | null;
}

let doing: Doing = {
  busy: null,
  nudge: [],
  note: null,
  refusal: null,
  cable: false,
  doubt: null,
  question: null,
  wish: null,
};
const watchers = new Set<() => void>();
const set = (part: Partial<Doing>) => {
  doing = { ...doing, ...part };
  for (const watcher of watchers) watcher();
};
export const useDoing = () =>
  useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    () => doing,
  );

export const ask = (question: Question) => set({ question });
export const dismiss = () => set({ question: null, refusal: null });

/** How long a refusal is worth reading. After that it would only be in the way of what is true now. */
const REFUSAL_MS = 9000;
const NO_ANSWER = "The telescope didn't answer. Try again";
/** What the console says to a move that only the count of turns is against. */
const ONLY_CABLE = "that would turn the telescope more than once round its cable";
let refused = { at: 0, timer: 0 };
export function refuse(words: string) {
  clearTimeout(refused.timer);
  refused = { at: performance.now(), timer: window.setTimeout(() => set({ refusal: null }), REFUSAL_MS) };
  set({ refusal: sentence(words), cable: words === ONLY_CABLE });
}
/** The screen is about something else now. One that has only just come up is that something. */
export const forget = () => {
  if (doing.refusal != null && performance.now() - refused.at > 1500) set({ refusal: null });
};

/**
 * No order takes longer to answer than this, and none that has a night's photograph to save, or has let go of the
 * focuser, longer than that.
 */
const [PATIENCE_MS, SAVING_MS] = [20_000, 90_000];
/** A small move is waited for to its end as well. */
const SAVES = /^(run\.end|plan\.hold|set\.over|kind\.|frame\.m)/;
/** How many orders have been given up for lost. What was to follow them is not done either. */
let lapses = 0;
/** Nothing that was asked is still to be answered: the telescope is only watched. It gets there out of reach as well. */
let watches = false;

/** An order whose answer never comes, or that went out just as the telescope went out of reach, ends all the same. */
function answered<T>(name: string, work: Promise<T>): Promise<T> {
  const began = performance.now();
  return new Promise<T>((done, fail) => {
    const watch = setInterval(() => {
      const n = getNight();
      const most = SAVES.test(name) || n.look != null ? SAVING_MS : PATIENCE_MS;
      // One thing to do may be several orders, and each of them has its time. While the console says that it is still
      // looking over the whole field, that order lives.
      if (watches || (n.online && (overField(n) || performance.now() - Math.max(began, lastChange()) < most))) return;
      // Given up once: whatever is asked for after that is another matter, although this may stay unanswered for long.
      clearInterval(watch);
      lapses += 1;
      fail(new Error(NO_ANSWER));
    }, 1000);
    work.then(done, fail).finally(() => clearInterval(watch));
  });
}

/** What the console says to an order while a night plan has the telescope. */
const PLANNED = /imaging plan is running/i;
/** And to a list that is longer than it takes. */
const FULL = /at most 20 targets/i;
/** And to one for the camera while darks or flats are taken, or the finder is lined up with it. */
const SETS = /a set of darks or flats/i;
const SCREWS = /held by the finder alignment/i;
const SHOOTING = "The camera is in the middle of a photo. Try again in a moment";

/** Run one deed: busy while it lasts, its refusal afterwards. A second tap meanwhile does nothing. */
export async function run(name: string, go: () => Promise<void>): Promise<boolean> {
  if (doing.busy != null) return false;
  const waits = CAMERA.has(name);
  set({ busy: waits ? WAITING : name, refusal: null, question: null });
  try {
    // Where the telescope goes is for this to say now, and what the viewfinder was about to do about that is not done.
    if (MOVES.has(name)) bound(null);
    if (waits) await withCamera(name, go);
    else {
      if (MOVES.has(name)) await settled().then(drop);
      await answered(name, go());
    }
    return true;
  } catch (error) {
    if (error instanceof Halted) return false;
    refuse(why(error));
    return false;
  } finally {
    set({ busy: null, note: null });
  }
}

/** Why an order came to nothing, in the console's words where it gave any. */
function why(error: unknown): string {
  if (!(error instanceof ApiError)) return NO_ANSWER;
  const all = unheard(getNight(), error.message);
  if (all != null) return all;
  // The plan was begun elsewhere a moment ago. By the time this is read, the page shows it, and how to end it.
  if (PLANNED.test(error.message)) return "It is photographing already. End that first";
  if (SETS.test(error.message)) return "It is taking darks or flats. Let it finish, or cancel that first";
  if (SCREWS.test(error.message)) return "The finder is being lined up with the camera. Stop that first";
  if (SHOT.test(error.message)) return SHOOTING;
  return FULL.test(error.message) ? "There is room for 20 on one night's list, and every panel is one" : error.message;
}

/** The deeds that set the telescope moving. From the tap on, the button on the screen is Stop. */
const MOVES = new Set([
  "move",
  "shoot",
  "move.again",
  "track.back",
  "align.swing",
  "run.start",
  "plan.on",
  "frame.move",
  "frame.middle",
  "frame.spot",
  "focus.beside",
  "focus.back",
]);
export const setsOff = (busy: string | null) => busy != null && MOVES.has(busy);

/** The deeds that need the camera to themselves. In the middle of a photo it takes no other order, and the photo is let be. */
const CAMERA = new Set<string>([
  "shoot",
  "run.start",
  "plan.on",
  "stack",
  "run.longer",
  "focus.start",
  "darks.take",
  "darks.anyway",
  "darks.match",
  "flats.take",
  "flats.darks",
  "flats.anyway",
  "flats.back",
  "camera",
  "camera.cool",
  "camera.stay",
  "collimate.start",
  "frame.look",
  "frame.longer",
  "frame.spot",
] satisfies (Deed | "shoot" | "stack" | "camera")[]);
/** What the page is at while such a deed waits. Nothing moves yet, so the button is only busy. */
const WAITING = "camera.free";

/**
 * What a photograph that waits for the camera was asked for with. Nobody has been told of it yet, so whoever goes
 * elsewhere meanwhile, or picks another length, has thought better of it.
 */
function meant(name: string): string {
  if (!["shoot", "run.start", "stack", "frame.spot"].includes(name)) return "";
  const [{ stage, target }, { seconds, until }] = [getPlace(), getUi()];
  return JSON.stringify([stage, target, seconds, until]);
}

/** Wait until the camera is free, then do it. Between the two somebody else may have begun another photo. */
async function withCamera(name: string, go: () => Promise<void>) {
  const before = halts + lapses;
  // Whatever was pressed may go to another step with it, at once.
  await Promise.resolve();
  let at = meant(name);
  const wanted = () => halts + lapses === before && meant(name) === at;
  const tell = (note: string) => set({ note });
  if (name === "stack") await centred(wanted, tell);
  for (let tries = 0; ; tries += 1) {
    if (!(await free(wanted, tell))) throw new Halted();
    set({ busy: name, note: null });
    try {
      return await answered(name, go());
    } catch (error) {
      if (tries === 2 || !(error instanceof ApiError) || !SHOT.test(error.message)) throw error;
      set({ busy: WAITING });
      // It may have gone to its own step before it was turned down.
      at = meant(name);
    }
  }
}

const session = (s: ObservingSession) => ({ session: s, now: s.time ?? Date.now() / 1000 });
const imaging = (view: ImagingView) => ({ imaging: asSet(view) });

const putSession = (edit: object) =>
  change(async () => {
    const response = await fetch("/api/session", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(edit),
    });
    const body = (await response.json().catch(() => null)) as (ObservingSession & { error?: string }) | null;
    if (!response.ok || body == null) throw new ApiError(body?.error ?? `${response.status} ${response.statusText}`);
    return body;
  }, session);

/** Whichever focuser is being turned, let it go: nothing moves while someone's hand is on it. A plain stack ends, too. */
async function letGo() {
  const before = halts;
  await endPlain("hand");
  const f = getNight();
  const which = focusing(f, finderAid(f));
  if (which === "camera") await endFocus();
  if (which === "finder") await endFinder();
  // That can take half a minute. Stop, pressed meanwhile, was for all that was to follow.
  if (halts !== before) throw new Halted();
}

/**
 * Keep the stars where they are while one of them is measured. With nothing holding the sky a star is drawn
 * out into a line and soon leaves the picture. Where it cannot be held, focusing goes on without.
 */
async function hold() {
  const f = getNight();
  // A mount that has not confirmed a Stop is left alone.
  if (holding(f) || moving(f) || running(f) || doing.doubt != null) return;
  await orders()(() => postTrack(true, true), session).catch(() => {});
}

// ---------------------------------------------------------------- start

export function chooseKind(kind: SessionKind, stop = false): Promise<unknown> | void {
  const other = kind === "imaging" ? "camera" : "eyepiece";
  // What a photograph costs is said in this page's words, and it is ended before anything changes.
  if (!stop && engaged(getNight())) return guarded(`Switch to the ${other}`, () => void chooseKind(kind, true));
  return run(`kind.${kind}`, async () => {
    const answer = await change(() => putSetupKind(kind, stop));
    if ("running" in answer) {
      ask({
        title: `Switch to the ${other}?`,
        line: `This stops what is running: ${answer.running.join(", ").toLowerCase()}.`,
        yes: "Stop it and switch",
        no: "Leave it",
        go: () => chooseKind(kind, true),
      });
    }
  });
}

/** `low`: how low the telescope goes there, where that is another height than before. */
export const saveSite = (lat: number, lon: number, low: number | null = null) =>
  run(
    "site",
    async () =>
      void (await putSession({ site: { lat_deg: lat, lon_deg: lon }, ...(low != null && { min_alt_deg: low }) })),
  );

/**
 * Set the camera. What the console has still to be told of it goes along: with a length of its own it is no longer taken
 * for one that has only just been switched on.
 */
const setTo = (edit: ImagingSettingsEdit) =>
  change(
    () => putImagingSettings({ ...getNight().imaging?.ahead, ...edit }),
    (view) => {
      setUi({ last: setHere(view, getUi().last) });
      return imaging(view);
    },
  );
export const setCamera = async (edit: ImagingSettingsEdit) => {
  const waits = doing.wish != null;
  set({ wish: { ...doing.wish, ...edit } });
  // In the middle of a photo the camera can't be told. Whatever is asked for until it can be, it hears at once.
  if (waits) return;
  const done = await run("camera", async () => {
    for (let told: ImagingSettingsEdit | null = null; told !== doing.wish;) {
      told = doing.wish!;
      await setTo(told);
    }
    // Whoever has switched it off wants no photograph to switch it on again.
    if (doing.wish?.cooler_on === false) noteCooler(false);
  });
  set({ wish: null });
  // How cold it is shows in no photo that soon.
  if (done && (edit.exposure_ms != null || edit.gain != null)) resettled(orders);
};

// ---------------------------------------------------------------- the telescope's parts

/** Where its computer is, and the code that one asks for. Without another code it keeps the one it was given before. */
export const saveHome = (address: string, code: string) =>
  run("address", async () => void (await putSession({ node: { address, ...(code !== "" && { token: code }) } })));

/** How long the finder camera may take to match its stars again. */
const AGAIN_MS = 10_000;

/**
 * Forget how the base stands and where the telescope pointed. The console learns both anew from the next stars it
 * matches. But after a move down or to the left it takes none of them, unless it knows how much slack the gears have,
 * and would then go nowhere for the rest of the night. So each motor makes a small step up and to the right first, and
 * where one of them is refused nothing is forgotten.
 */
async function startOver() {
  const order = orders();
  const { track } = getNight().session ?? {};
  if (track != null && track.state !== "off") await change(() => postTrack(false), session);
  for (const way of ["up", "right"] as const) await order(() => postNudge(way, "coarse", "mount"));
  // The last step is still being made when it is answered.
  await still();
  await change(
    () => resetModel("night"),
    () => ({ session: { ...getNight().session!, model: undefined }, slips: { n: 0, on: true } }),
  );
  set({ note: "It is finding itself again." });
  for (const until = performance.now() + AGAIN_MS; performance.now() < until; await nap(250))
    // What it knows of how the mount is built stays, so there is a model all the same.
    if ((getNight().session?.model?.syncs ?? 0) > 0) return;
  refuse("It can't see the stars. It finds itself again as soon as it does");
}
const nap = (ms: number) => new Promise((then) => setTimeout(then, ms));

/** Tonight's focus counts no more, and nor do the flats of before. */
const changed = (stop: boolean): Promise<unknown> =>
  run("optics.changed", async () => {
    try {
      await change(
        () => postSetupReset("optics", stop),
        (setup) => ({ setup }),
      );
    } catch (error) {
      if (stop || !(error instanceof ApiError) || !/with stop true/.test(error.message)) throw error;
      return ask({
        title: "The camera is busy",
        line: "What it is doing has to end first.",
        yes: "End it and start over",
        no: "Leave it",
        go: () => changed(true),
      });
    }
    // The console goes on taking a focus that was skipped for skipped.
    if (step(getNight(), "imaging_focus")?.state === "skipped")
      await change(
        () => postSetupStep("imaging_focus", "unskip"),
        (setup) => ({ setup }),
      );
    close();
    visit("focus");
  });

/** Something in the way of the light is another one now, or sits elsewhere. The console can't tell, and it can't be undone. */
export const changedOptics = () =>
  ask({
    title: "Focus again from the start?",
    line: "Tonight's focus no longer counts, nor do flats taken until now, today's included. Take new ones after this. Darks stay.",
    yes: "Start over",
    no: "No",
    go: () => (engaged(getNight()) ? guarded("Start over", () => void changed(true)) : changed(false)),
  });

export const wholeSensor = () =>
  ask({
    title: "Use the whole sensor?",
    line: "Darks and flats taken with only a part of it no longer fit.",
    yes: "Use all of it",
    no: "Leave it",
    go: () => run("camera", async () => void (await change(putImagingWholeSensor, imaging))),
  });
export const fullPhotos = () =>
  ask({
    title: "Photos at full size?",
    line: "Darks and flats taken at the size they have now no longer fit.",
    yes: "Full size",
    no: "Leave it",
    go: () => setCamera({ binning: 1 }),
  });

/** A list that was left on waits for its first target, on a night with an eyepiece. */
export function endLeftOn() {
  const left = leftOn(getNight());
  if (left == null) return;
  const { at, name } = left;
  ask({
    title: `End ${name ?? "tonight's list"}?`,
    line: `${at != null ? `At ${clock(at)} it` : "It"} would move and photograph by itself.`,
    yes: "End it",
    no: "Leave it",
    go: () =>
      run("list.end", async () => {
        await change(
          () => postImagingPlanStop(false),
          (plan) => ({ plan: planOf(plan) }),
        );
      }),
    open: (n) => leftOn(n) != null,
  });
}

/** Keep what the finder camera sees from now on, or no more of it. */
export const record = (on: boolean) => run("record", async () => void (await change(() => postRecord(on), session)));

/** And some of its next pictures in full size. */
export const recordFull = () =>
  run("record.full", async () => void (await change(() => postRecordRaw(FULL_SIZE), session)));

// ---------------------------------------------------------------- going places

/** Somebody has looked, and the cables are free. The move that was refused is not made by itself. */
export const cablesFree = () => run("cable.free", async () => void (await change(postCableFree, session)));

/** How many times Stop has been pressed. It ends what is about to be asked of the mount, as well as what it is doing. */
let halts = 0;
/** How many times something has been asked of the mount. An old Stop is not sent again after that. */
let given = 0;
class Halted extends Error {}

/** The console's words for a mount that will take an order in a moment, but not this moment. */
const NOT_YET = /already moving|mount is moving|a GoTo is already running|not tracking yet/i;

/**
 * Orders for the mount, given one after another. One just told to stop rolls on for a second or
 * two and takes no other until it is still, so an order waits for that. None is given once Stop
 * has been pressed, however long ago it was asked for, or once it is not wanted any more.
 */
function orders(wanted = () => true) {
  const before = halts + lapses;
  const stops = halts;
  given += 1;
  return async <T>(give: () => Promise<T>, take?: (answer: T) => Partial<Night>): Promise<T> => {
    for (let tries = 0; ; tries += 1) {
      if (halts + lapses !== before || !wanted()) throw new Halted();
      try {
        const answer = await change(give, take);
        if (halts === stops) return answer;
        // Stop was pressed while this was on its way, and may have been there first. So it is said once more.
        void halt();
        throw new Halted();
      } catch (error) {
        if (error instanceof Halted) throw error;
        if (halts !== stops) {
          // Refused, it moves nothing. Without an answer it may have got there after all, and after that Stop.
          if (!(error instanceof ApiError)) void halt();
          throw new Halted();
        }
        if (tries === 25 || !(error instanceof ApiError) || !NOT_YET.test(error.message)) throw error;
        await new Promise((again) => setTimeout(again, 400));
      }
    }
  };
}
type Order = ReturnType<typeof orders>;

/** How long a telescope told to stop may roll on, how soon that is worth a word, and how old what is known of it may be. */
const [ROLL_MS, SOON_MS, STALE_MS] = [12_000, 1500, 600];

/**
 * Wait until the telescope stands still, or only follows the sky. A night plan is taken at once, and given up for
 * good when the mount then turns down its first move, as it does while it is still rolling to a stop.
 */
async function still() {
  const before = halts + lapses;
  const began = performance.now();
  for (;;) {
    const at = performance.now();
    const { mount, track } = (await (await fetch("/api/session")).json()) as ObservingSession;
    const follows = track?.wanted === true && track.state !== "armed";
    if (mount?.connected !== true || follows || (!mount.moving && at - lastChange() > STALE_MS)) return;
    if (at - began > ROLL_MS) throw new ApiError("The mount is still moving. Stop it first");
    if (at - began > SOON_MS) set({ note: "It starts as soon as the telescope stands still." });
    await new Promise((again) => setTimeout(again, 300));
    if (halts + lapses !== before) throw new Halted();
  }
}

/** Go to the chosen target, and take hold of it on arrival. `off` is for once it has set out, and that can be seen. */
async function setOut(order: Order, off?: () => void) {
  await endPlain("hand");
  // To what it believes it is on the console sends it nowhere, though the arrows or a push have moved it off. It has to let
  // go of that first, and goes there as it takes hold again.
  const { track, target } = getNight().session ?? {};
  const held = track?.state === "tracking" && track.push == null && track.target?.id === target?.id;
  if (held && !inTheMiddle(getNight())) await order(() => postTrack(false));
  else await order(() => postMotion("/api/goto"));
  try {
    // Asked for now, it waits its turn. The answer to this one is the first that says that it moves.
    await holdOn(order);
  } finally {
    off?.();
  }
}

/** The choice is made. The next visit to the list starts afresh, with the best of what is left. */
const CHOSEN = { picked: null, query: null, found: null, raised: false, panels: null, then: null };

/** Where whoever has sent the telescope somewhere waits for it: on a camera night that is at the viewfinder. */
const follow = () => visit(camera(getNight()) ? "aim" : null);

/** What the console is told to go to. It doesn't know the Moon, so of that it gets the place it stands at right now. */
function toldAs(target: string): string {
  const { session: s, now } = getNight();
  return target === MOON && s?.site != null
    ? toConsole(moonFrom({ lat: s.site.lat_deg, lon: s.site.lon_deg }, now))
    : target;
}

/** Go there once more. The Moon has gone on since, so a move back to it begins with where it is by now. */
async function goAgain(target: Named | null | undefined) {
  // A step of the arrows that is still to come would only push it aside again.
  putAwayArrows();
  const order = orders();
  const n = getNight();
  if (knownAs(n, target) === MOON) await putSession({ target: toldAs(MOON) });
  else if (target != null && target.id !== "here" && target.id !== n.session?.target?.id)
    await putSession({ target: exactly(target) });
  await setOut(order);
}

/** Hold whatever it points at. */
async function holdHere() {
  try {
    await orders()(() => postTrack(true, true), session);
    setNight({ heldHere: getNight().now });
  } catch (error) {
    throw error instanceof ApiError ? new ApiError(unheld(error.message)) : error;
  }
}

/**
 * Send the telescope to a place and hold it there. Asked for in the middle of another move, it ends that one. `off`: what
 * the page does as soon as it is on its way.
 */
async function go(target: string, off: () => void) {
  const order = orders();
  await letGo();
  if (moving(getNight())) await change(postStop);
  await putSession({ target: toldAs(target) });
  await setOut(order, () => {
    setUi(CHOSEN);
    off();
  });
}
/** Where somebody wants to see it, and photograph it. */
async function goThere(target: string) {
  await go(target, follow);
  onItsWay();
}
export const goTo = (target: string) => run("move", () => goThere(target));

// ---------------------------------------------------------------- framing

/**
 * The telescope is on its way to what is chosen, and somebody here has sent it there. Once it stands the camera takes a
 * photo, and what was meant to be in its middle is brought there. Of a photo that comes to nothing the viewfinder says so.
 */
function onItsWay() {
  const n = getNight();
  if (!camera(n) || n.session?.target == null) return;
  bound(exactly(n.session.target));
  if (!onMoon(n)) look({ orders, moved: true }).catch(() => {});
}

/** Out of reach for longer than that, whoever has sent it somewhere has gone to see. In seconds. */
const BACK_S = 120;
/** Told to go there just as it went out of reach. Once it can be heard again it says whether that has got through. */
async function goesThere(name: string): Promise<boolean> {
  const [then, stopped, asked] = [getNight().now, halts, given];
  const over = () => halts !== stopped || given !== asked;
  if (!(await until((n) => n.online && n.now > then, over, BACK_S))) return false;
  const { target, goto: g } = getNight().session ?? {};
  return target != null && exactly(target) === name && g?.target_id === target.id && !broken(getNight());
}

/**
 * Point it a little beside where it is, or back. The viewfinder stays, and says how it goes. `shift`: how the picture
 * lies meanwhile. When nothing comes of it, what was chosen before is chosen again: the name of a place that it never
 * got to is of no use to anybody.
 */
async function pointAt(name: string, shift: Dragged | null) {
  const [{ dragged }, { target }] = [getUi(), getNight().session ?? {}];
  const [before, lost] = [halts + lapses, lapses];
  const order = orders();
  const mine = given;
  await putSession({ target: name });
  setUi({ dragged: shift && { ...shift, sent: name } });
  try {
    await setOut(order);
    watches = true;
    if (!(await lands(() => halts + lapses !== before))) {
      // Why it is not followed the viewfinder says by itself.
      const [n, why] = [getNight(), moveView(getNight()).line];
      throw halts + lapses === before && broken(n) && why != null ? new ApiError(why) : new Halted();
    }
  } catch (error) {
    // Without an answer it gets there all the same, if the console has heard as much as that.
    const unheard = lapses !== lost || !(error instanceof ApiError || error instanceof Halted);
    if (unheard && (await goesThere(name))) {
      set({ refusal: null });
      setUi({ framings: framing(getUi().framings, name, getNight().now) });
      return onItsWay();
    }
    // Something else has been asked for meanwhile.
    if (given !== mine) throw error;
    setUi({ dragged });
    await putSession({ target: target != null ? exactly(target) : null }).catch(() => {});
    // Told to follow once it was there, it holds nothing, and would still pass for following.
    if (getNight().session?.track?.state === "armed") await change(() => postTrack(false), session).catch(() => {});
    throw error;
  } finally {
    watches = false;
  }
  setUi({ framings: framing(getUi().framings, name, getNight().now) });
  onItsWay();
}

/** Before another photograph of the same: to the viewfinder. False: it has to be sent there first. */
function toViewfinder(): boolean {
  const n = getNight();
  const name = chosen() ?? n.imaging?.run?.target.name ?? null;
  // Put away or let go of since, that begins on the target's own page.
  const away = name != null && framed(name)?.of !== null && !standsOn(n, name);
  visit(away ? "choose" : "aim", away ? itself(name) : null);
  return !away;
}

/** The next longer photo is picked, and the viewfinder shows what the camera sees with that before anything begins. */
async function longerPhotos() {
  const { settings, camera: info } = getNight().imaging ?? {};
  const { more } = beside((settings?.exposure_ms ?? 0) / 1000, info);
  if (more != null) await setTo({ exposure_ms: more * 1000 });
  if (toViewfinder()) await look({ orders });
}

/**
 * The viewfinder was opened by a hand. The camera takes a photo for it, unless the last one was taken here. One that
 * nobody has matched, with another since that was broken off, could never be dragged.
 */
export function glance() {
  const n = getNight();
  if (getPlace().stage !== "aim" || navigator.userActivation?.isActive === false) return;
  // The tap that has led here may still be under way.
  if (doing.busy != null && doing.busy !== "go.aim") return;
  const photo = photoOn(n, null);
  const serves = photo != null && (photo.match != null || matchable(n.imaging, photo));
  if (n.aiming == null && !serves && !moving(n) && !taken(n) && !onMoon(n)) look({ orders }).catch(() => {});
}

/** What was dragged to the middle of the photo is where to point. */
async function moveThere() {
  const n = getNight();
  const { dragged } = getUi();
  const { match } = photoOn(n, dragged) ?? {};
  if (!loose(dragged, photoOn(n, dragged)) || match == null || typeof match !== "object") return;
  visit("aim");
  // Let go of somewhere else, or on a bare spot, it is beside nothing that has a name.
  const { track } = n.session ?? {};
  const from = track?.push != null || track?.target?.id === "here" ? null : held(n);
  await pointAt(placeFor(from ?? null, pulled(match, dragged.by)), dragged);
}

/** Back to the target itself, and the picture goes back by as much as that is off its middle. */
async function middleAgain() {
  const n = getNight();
  const at = held(n);
  if (at == null) return;
  visit("aim");
  const [photo, home] = [photoOn(n, null), homeOf(at)];
  const match = photo?.match;
  const known = home != null && match != null && typeof match === "object";
  await pointAt(itself(exactly(at)), known ? { photo: photo!, by: toMiddle(match, home) } : null);
}

/** Somebody pushes it there by hand. The console only has to know where to, and then says which way. */
export const pushTo = (target: string) =>
  run("push", async () => {
    await letGo();
    await putSession({ target: toldAs(target) });
    const { now, session: s } = getNight();
    if (s?.target != null) headFor(s.target.id);
    begin(now);
    setUi(CHOSEN);
    visit(null);
  });

export interface Shot {
  /** Seconds of photographing. It ends sooner by itself if the target sinks too low. */
  seconds: number;
  /** Keep every photo as well as the stack, to finish the picture on a computer. */
  keep: boolean;
  /** Then the telescope puts itself away. For that the console has it as a list of one, which counts in its own way. */
  away?: PlanShare;
}

/** As the console takes it: whole seconds, a minute at least. */
const duration = (seconds: number) => Math.round(Math.min(LONGEST_S, Math.max(60, seconds)));

/** `here`: from where the telescope stands, for a few minutes. Nothing moves for that, and there is nothing to look at first. */
async function shoot(target: string | null, shot: Shot, here = false) {
  const order = orders();
  await letGo();
  if (moving(getNight())) await change(postStop);
  if (target != null && !(here && target === chosen())) await putSession({ target });
  if (here) await stackHere(shot.seconds);
  else await askFor(shot, order);
  setUi(CHOSEN);
  visit(null);
}
/** What is chosen, by the name that the console has for it. */
const chosen = () => {
  const { target } = getNight().session ?? {};
  return target != null ? exactly(target) : null;
};

/**
 * Photograph a target, or the one already chosen: the console goes there, checks focus, centres it and stacks. For a few
 * minutes of what the telescope is on already that is too much.
 */
export function photograph(target: string | null, shot: Shot) {
  const here = shot.seconds <= PLAIN_S && standsOn(getNight(), target);
  // Then there is nothing to stop either.
  return run(here ? "stack" : "shoot", () => shoot(target, shot, here));
}

/** The same of what the camera sees where that has no name. The console takes its place in the sky for one. */
export const photographSpot = (shot: Shot) => run(shot.seconds <= PLAIN_S ? "stack" : "shoot", () => shootSpot(shot));
async function shootSpot(shot: Shot) {
  if (shot.seconds <= PLAIN_S) return shoot(null, shot, true);
  const spot = spotOf(getNight());
  if (spot != null) await shoot(writtenOut(spot), shot);
}

/** Ask the console to photograph what is chosen. */
async function askFor({ seconds, keep, away }: Shot, order: Order) {
  if (away == null) {
    await sendAhead();
    await coolAgain();
    return order(() => postImagingRun({ duration_s: duration(seconds), keep_subs: keep }), shotBegun);
  }
  // It takes the place of the console's list, and by now that may be one that somebody still wants.
  await unchanged();
  await still();
  await sendAhead();
  await coolAgain();
  const target = chosen() ?? "";
  // Until it is begun the page isn't told of it: for that moment it would be tonight's list.
  const plan = await putImagingPlan([{ target, ...away, keep_subs: keep }]);
  try {
    // The console wants it a little higher for a list than for a photograph, and would put the telescope away at once.
    if (plan?.expected.length === 0)
      throw new ApiError(`${capital(plainly(target))} is low too soon for that. Have it stay there instead`);
    listBegun();
    return await order(
      () => postImagingPlanStart(),
      (plan) => ({ plan: planOf(plan) }),
    );
  } catch (error) {
    // Nobody has made that list, so it isn't to be found as tonight's.
    await change(
      () => putImagingPlan([]),
      () => ({ plan: null }),
    ).catch(() => {});
    throw error;
  }
}

// ---------------------------------------------------------------- a plain stack

/**
 * Photograph from where the telescope stands: a plain stack of so many seconds. It begins at once, or as soon as the
 * telescope has come to rest after a move, since every photo is laid on the first one. What it needs after that is
 * seen to by `tend`.
 */
export async function stackHere(seconds: number) {
  await letGo();
  // Pushed there, it is still on what it was pushed off, as far as the console is told.
  const { track } = getNight().session ?? {};
  if (!holding(getNight()) || track?.push != null) await orders()(() => postTrack(true, true), session);
  const n = getNight();
  noteBare({ id: null, at: n.now, ...ofNow(n), seconds });
  if (steady(n)) await beginPlain();
}

async function beginPlain() {
  try {
    await sendAhead();
    await coolAgain();
    const [n, { bare }] = [getNight(), getUi()];
    if (bare?.seconds == null || bare.id != null) return;
    const subs = photosIn(bare.seconds, (n.imaging?.settings?.exposure_ms ?? 1000) / 1000);
    noteBare({ ...bare, ...ofNow(n), sent: subs });
    await change(() => postImagingStack({ subs }), imaging);
  } catch (error) {
    // Where only the answer is lost it may have begun all the same. If it has not, it is asked for once more, and so it
    // is when somebody else has just had the camera take a photo.
    if (!(error instanceof ApiError)) return;
    if (!SHOT.test(error.message)) noteBare(null);
    throw error;
  }
}

/** The console saves what it has, and this phone keeps in mind why it is over. */
async function endPlain(why: Why) {
  const { bare } = getUi();
  if (bare == null || running(getNight())?.bare == null) return;
  // It has not begun yet.
  if (bare.id == null) return noteBare(null);
  noteBare({ ...bare, why });
  await change(deleteImagingStack, imaging);
}

/**
 * Change something about the stack that is going on. Asked for just as that ends, the console takes it for the start of
 * a new one with no end to it.
 */
async function alter(edit: StackStart) {
  const its = stackOf(getNight())?.id;
  const before = await answered("stack", getImaging());
  if (before.stack?.id !== its || before.stack?.state !== "stacking") return;
  const { stack } = await change(() => answered("stack", postImagingStack(edit)), imaging);
  if (stack != null && stack.id !== its) await change(deleteImagingStack, imaging);
}

let tending = false;
/** So long between one thing done for it and the next, or an order that comes to nothing would be sent without a break. */
const TEND_MS = 2000;
/**
 * See to a plain stack that this phone has begun: the console does not end it when its time is up, nor when the
 * telescope is somewhere else by then. Whatever somebody is having done just now comes first.
 */
export async function tend(n: Night) {
  const care = careFor(n, getUi().bare);
  if (care == null || tending || doing.busy != null) return;
  tending = true;
  try {
    if (care.what === "forget") return noteBare(null);
    // As if somebody had pressed for it: the camera may have a photo on its way.
    if (care.what === "begin") return void (await run("stack", beginPlain));
    if (care.what === "more") return await alter({ subs: care.subs });
    await answered("run.end", endPlain(care.why));
    const last = getNight().imaging?.run;
    const end = last?.bare != null && !justEnded(getNight()) ? plainEnd(last) : null;
    // There is another target by now, and no screen to say this on.
    if (end != null) refuse(inPassing(end));
  } catch {
    // Not heard, it is told again.
  } finally {
    setTimeout(() => (tending = false), TEND_MS);
  }
}

// ---------------------------------------------------------------- several targets in one night

/**
 * What tells one list from another. Only one that has not begun is a list still to be made, or one that has ended: what
 * that night has done is not to be undone by an older list. One that is at work is nobody's to change.
 */
const keyOf = (plan: PlanView | null | undefined) =>
  plan?.state === "ready"
    ? JSON.stringify(plan.items.map((i) => [i.name, i.duration_s, i.until_set, i.subs, i.keep_subs]))
    : planActive(plan)
      ? "on"
      : plan?.ended != null
        ? `left ${plan.ended.at}`
        : "";
/** The console's list as it was when this phone last changed it, or read it to change it. */
let base = "";
/** What this phone last told the console, word for word, and what the console's list was from then on. */
let [told, made] = ["", ""];

const LIST = "finder.list";
/** A phone drops a page it has not seen for a while. The list, and who set which time, are still there then. */
const keepList = () => {
  try {
    const { several } = getUi();
    if (several == null) localStorage.removeItem(LIST);
    else localStorage.setItem(LIST, JSON.stringify({ several, base, told, made, at: Date.now() / 1000 }));
  } catch {
    // It holds until the page closes.
  }
};
try {
  const kept = JSON.parse(localStorage.getItem(LIST) ?? "null") as Record<string, unknown> | null;
  if (kept != null && Math.abs(Date.now() / 1000 - Number(kept["at"])) < 12 * 3600) {
    [base, told, made] = [String(kept["base"]), String(kept["told"]), String(kept["made"])];
    setUi({ several: kept["several"] as Wanted[] });
  }
} catch {
  // Nothing kept, or nothing that can be read.
}

/** Changed somewhere else since this phone last had a hand in it, the console's list is the one that counts. */
export const mine = (n: Night) => getUi().several != null && keyOf(n.plan) === base;

/** Tonight's list. */
export function listed(n: Night): Wanted[] {
  if (mine(n)) return getUi().several!;
  return n.plan?.state === "ready" || unfinished(n.plan, n.now) ? listOf(n.plan!, n.now) : [];
}

/**
 * It is what is left of a list that has ended, nobody has changed anything about that, and the console would go on with
 * all of it. What had its time without a picture it would not take again.
 */
export const leftOver = (n: Night) =>
  !mine(n) && unfinished(n.plan, n.now) && !n.plan.items.some((i) => i.done && !finished(i));

const gridsOf = (list: Wanted[]) => list.flatMap((w) => w.grid ?? []);

/** Change the list. The night's own page tells the console. */
export function relist(list: Wanted[]) {
  rememberDone(gridsOf(list));
  base = keyOf(getNight().plan);
  setUi({ several: list });
  keepList();
}

const unlist = () => {
  setUi({ several: null });
  keepList();
};

/**
 * The list can be changed in the chat or on another phone while this one shows it. It is looked at once more before
 * anything is done to it, and what somebody else has made of it is shown here first.
 */
async function unchanged() {
  const shown = keyOf(getNight().plan);
  // Everything that is to be told waits for this, so it cannot take for ever.
  const plan = planOf(await answered("list", getImagingPlan()));
  // A list of one is a photograph here, whether it is over or not.
  const now = asOne(getNight(), plan);
  if (keyOf(now.plan) === shown && !planActive(now.alone)) return;
  setNight({ plan });
  // Begun by somebody else, the page goes there by itself.
  if (planActive(plan)) throw new Halted();
  throw new ApiError("Tonight's list was just changed somewhere else. This is how it is now");
}

/** Where a list leaves the telescope when it is done. One that the console has not got yet puts it away. */
export function putAway({ plan }: Pick<Night, "plan">): boolean {
  const { away } = getUi();
  return plan?.ended != null && away?.after === plan.ended.at ? away.on : (plan?.rest_at_end ?? true);
}

/**
 * Give the console a list. After one made of what another night left it would put the telescope away again, so where
 * that is to stay is said once more, and the last word on it counts.
 */
async function put(items: PlanRequestItem[]): Promise<PlanView | null> {
  const { plan: left } = getNight();
  let plan = await putImagingPlan(items);
  let away = true;
  while (plan != null && unfinished(left, getNight().now) && putAway({ plan: left }) !== away) {
    away = !away;
    plan = await putImagingPlanRestAtEnd(away);
  }
  return plan;
}

let toTell: PlanRequestItem[] | null = null;
let telling: Promise<void> | null = null;

/**
 * The console has the list just as this page would ask for it, so what it expects of the night is what will happen.
 * While another is on its way there that is not so, even when this is what it has now. Nor is it once a night has
 * used the list up, even when the same is asked for again.
 */
export function agreed(items: PlanRequestItem[]): boolean {
  const n = getNight();
  if (!mine(n)) return !unfinished(n.plan, n.now) || leftOver(n);
  return telling == null && JSON.stringify(items) === told && keyOf(n.plan) === made;
}

/** Give the console the list. While one is on its way only the newest of those that follow is worth sending. */
function tell(items: PlanRequestItem[]): Promise<void> {
  toTell = items;
  return (telling ??= (async () => {
    try {
      await unchanged();
      // What the console expects of the disk goes by how long each photo is. It is told once more before the list begins.
      await sendAhead().catch(() => {});
      while (toTell != null) {
        const now = toTell;
        toTell = null;
        await change(
          () => answered("list", put(now)),
          (answer) => {
            const plan = planOf(answer);
            told = JSON.stringify(now);
            base = made = keyOf(plan);
            keepList();
            return { plan };
          },
        );
      }
    } finally {
      [telling, toTell] = [null, null];
      // Now it is agreed, and the page can show what the console makes of it.
      setUi({});
    }
  })());
}

/** Keep the console's list the same as this phone's, while someone is changing it. */
export async function arrange(items: PlanRequestItem[]) {
  // Changed somewhere else, it is no longer for this phone to say.
  if (!mine(getNight()) || agreed(items)) return;
  // The console takes none while a list of one is at work. It is told before the night begins, if not sooner.
  if (planActive(getNight().alone)) return;
  try {
    await tell(items);
  } catch (error) {
    if (!(error instanceof Halted)) refuse(why(error));
  }
}

/** Keep every photo from now on, or only the stacked pictures: of what is on tonight's list as well. */
export function keepPhotos(keep: boolean) {
  setUi({ keep });
  const list = listed(getNight());
  if (list.length > 0) relist(list.map(({ keep: _, ...w }) => w));
}

const empty = async () => {
  await tell([]);
  unlist();
};

/**
 * What came off the list. A mosaic that is not begun is kept in mind as it was: it took more than the one tap that a
 * slip takes. One that is starts over, as was said before it went.
 */
function letGoOf(gone: Wanted[]) {
  const mosaic = gone.find((w) => w.grid != null);
  if (mosaic != null) setUi({ mosaic: loss([mosaic]) != null ? null : mosaic });
}

/** Nothing is left of it. */
export const clearNight = () =>
  run("night", async () => {
    const all = listed(getNight());
    await empty();
    letGoOf(all);
    visit("choose");
  });

/** Take some off the list. */
export function takeOff(which: (w: Wanted) => boolean) {
  const gone = listed(getNight()).filter(which);
  const go = () => {
    const rest = listed(getNight()).filter((w) => !which(w));
    letGoOf(gone);
    if (rest.length > 0) return relist(rest);
    // Only a list is told on its own page. That there is none any more is said here, and that page is of no use then.
    void run("night", async () => {
      await empty();
      if (getPlace().stage === "night") visit("choose");
    });
  };
  const line = loss(gone);
  if (line == null) go();
  else ask({ title: "Take it off the list?", line, yes: "Take it off", no: "Keep it", go });
  return line == null;
}

/** Whether the telescope puts itself away when the night is done. */
export const restAtEnd = (on: boolean) =>
  run("night", async () => {
    // Of a list that has ended the console takes no word on that. It is told once it goes on.
    const { plan } = getNight();
    if (unfinished(plan, getNight().now)) return setUi({ away: { after: plan.ended!.at, on } });
    await change(
      () => putImagingPlanRestAtEnd(on),
      (plan) => ({ plan: planOf(plan) }),
    );
  });

/** The camera was cold tonight, and what somebody did since has switched its cooler off without a word. */
async function coolAgain() {
  const to = toCool(getNight());
  if (to == null) return;
  await change(() => putImagingSettings({ cooler_on: true, set_temp_c: to }), imaging);
  noteCooler(true);
}

/** The console goes from target to target by itself from here on. `on`: from what each has got already. */
async function setGoing(order: Order, on: boolean) {
  const stays = on && !putAway(getNight());
  // Carried on, the console has the camera as it was for the list, whatever this phone has seen before.
  if (!on) await coolAgain();
  else if (toCool(getNight()) != null) noteCooler(true);
  listBegun();
  await order(
    () => postImagingPlanStart(on),
    (plan) => ({ plan: planOf(plan) }),
  );
  // Carried on, the console means to put the telescope away again, whatever was asked for before.
  if (stays)
    await change(
      () => putImagingPlanRestAtEnd(false),
      (plan) => ({ plan: planOf(plan) }),
    );
}

/** Begin the night, or go on with what is left of another one. */
export const startNight = (items: PlanRequestItem[]) =>
  run("shoot", async () => {
    const order = orders();
    const on = leftOver(getNight());
    if (agreed(items)) await unchanged();
    else {
      // Of a new list the console knows only what it leaves out, and no longer why.
      rememberDone(gridsOf(listed(getNight())));
      await tell(items);
    }
    await letGo();
    if (moving(getNight())) await change(postStop);
    await still();
    if (!on) await sendAhead();
    await setGoing(order, on);
    setUi({ ...CHOSEN, mosaic: null });
    unlist();
    visit(null);
  });

// ---------------------------------------------------------------- ending what is under way

/**
 * End something, and then do what it was in the way of. Stop, pressed while the photograph was being saved or the camera
 * was still in the middle of a dark, was for what was to follow as well.
 */
async function first(name: string, end: () => Promise<void>, then?: () => void) {
  const before = halts;
  if ((await run(name, end)) && halts === before) then?.();
}

/** Of a list of one that has a picture from before a cloud and nothing in the next one yet. */
const SAVED = "What it has so far is saved.";

/** Before leaving a run in progress for something else, or darks or flats, say what that costs. */
export function guarded(next: string, go: () => void, end = () => endRun()) {
  const f = getNight();
  const current = running(f);
  const plan = planned(f);
  const set = taking(f);
  if (collimating(f))
    return ask({
      title: "Stop the collimation check?",
      line: "It has the camera until then.",
      yes: next,
      no: "Keep going",
      go: () => first("collimate.stop", stopCollimating, go),
      open: collimating,
    });
  // On its way to be put away it is stopped like on any other. What it has photographed is saved. The order that led
  // here has to be over first, or this one comes to nothing.
  if (resting(f)) return void setTimeout(() => void first("run.end", stopResting, go));
  const lining = aligning(f);
  if (lining != null)
    return ask({
      title: "Stop lining up the finder?",
      line: lining.line!,
      yes: next,
      no: "Keep going",
      go: () => first("finderline.stop", stopLining, go),
      open: (n) => liningUp(n) != null,
    });
  if (current == null && !plan) {
    if (set == null) return go();
    if (!allIn(set)) return askToStop(set, next, go);
    // They are as good as done, and nothing is lost by waiting for that.
    setTimeout(() => void first("set.over", () => over(set, true), go));
    return;
  }
  const got = current?.subs.stacked ?? 0;
  ask({
    title: plan ? "End the night?" : `End the photograph of ${runName(f, current!)}?`,
    line: plan
      ? `${planEnds(f, current)}.`
      : got > 0
        ? `Its ${count(got, "photo")} will be saved first.`
        : savedBefore(f) != null
          ? SAVED
          : "It has no photos yet.",
    yes: next,
    no: "Keep going",
    go: () => first("run.end", end, go),
    open: under(f),
  });
}

/** Whether what was under way when a question was asked still is. Being put away it is over. */
const under = (f: Night) => {
  const id = running(f)?.id;
  // To the console a list of one can be several photographs.
  if (planActive(f.alone)) return (n: Night) => planActive(n.alone) && !resting(n);
  return (n: Night) => (planned(f) ? planned(n) && !resting(n) : running(n)?.id === id);
};
const resting = (f: Night) => (f.alone ?? f.plan)?.state === "resting";

/** The telescope is a night plan's, whether it is photographing just now or waiting for its next target. */
const planned = (f: Night) => running(f)?.by === "plan" || planning(f) != null;

/** What ending a run costs when it is one of a night plan's: the others go with it. A mosaic waits to be finished. */
const planEnds = (f: Night, current: ImagingRun | null) => {
  const got = current?.subs.stacked ?? 0;
  const whose = current != null && (isPanel(f, current) ? "This panel" : capital(runName(f, current)));
  const saved = got > 0 ? `${whose}'s ${count(got, "photo")} will be saved. ` : "";
  const [on, left] = [f.plan?.current?.item, f.plan?.expected ?? []];
  // The one that is on has its picture once it has had its time.
  const waits = f.plan?.items.some((i, at) => i.panel != null && (at === on ? !hadItsShare(f.plan!, i) : !finished(i)));
  // It may be the last one that anything is expected of.
  if (!waits && on != null && left.length > 0 && left.every((run) => run.item === on))
    return saved !== "" ? saved.slice(0, -2) : "It has no photos yet";
  return `${saved}The rest of the list ${waits ? "waits for another night" : "won't be photographed"}`;
};

// ---------------------------------------------------------------- collimation

/** Begin it, and stay on its screen: what becomes of it is said there. */
async function beginCollimating() {
  await letGo();
  await sendAhead();
  await change(postImagingCollimation, imaging);
  visit("collimate");
}

async function stopCollimating() {
  await change(deleteImagingCollimation, imaging);
}

/** Darks or flats that are stopped are lost: the console keeps only what comes of all of them together. */
function askToStop(set: CalibrationSet, yes: string, then?: () => void) {
  const theirs = set.state === "flat_darks";
  ask({
    title: `Stop taking ${set.kind === "dark" ? "darks" : "flats"}?`,
    line: theirs
      ? "The flats are of no use without these darks, so they are lost too."
      : set.taken > 0
        ? `The ${set.taken > 1 ? `${set.taken} so far are` : "one so far is"} lost.`
        : "It has only just begun.",
    yes,
    no: "Keep going",
    go: () => first("set.stop", () => stopSet(set), then),
    open: (n) => {
      const now = taking(n);
      return now?.id === set.id && (then != null || !allIn(now));
    },
  });
}

async function stopSet(set: CalibrationSet) {
  // Once they are done, what has come of them has the very name of the set, and would be removed by it. This phone may
  // not have heard of that yet, so it asks once more.
  const now = atWork((await change(getCalibration, calibration)).set);
  if (now?.id === set.id && !allIn(now)) await change(() => deleteCalibration(set.id), calibration);
  await over(set);
}

/**
 * Until it lets go of the camera, that takes no other order: told to stop, it is in the middle of a photo, and once all of
 * them are in it puts them together. `tell`: say so, where someone waits for something else.
 */
async function over({ id }: CalibrationSet, tell = false) {
  const before = lapses;
  if (tell) set({ note: "It begins as soon as the last ones are put together." });
  while (lapses === before && taking(getNight())?.id === id) await new Promise((again) => setTimeout(again, 100));
}

const calibration = (answer: ImagingCalibration): Partial<Night> => {
  const { imaging } = getNight();
  return { imaging: imaging && { ...imaging, calibration: answer } };
};

const endRun = async (rest = false) => {
  // Ended as a run, a plan's would take the plan with it, and whether the telescope then rests would be the plan's to say.
  if (planned(getNight()) || planActive(getNight().alone)) {
    await change(
      () => postImagingPlanStop(rest),
      (plan) => ({ plan: planOf(plan) }),
    );
    // On its way to rest it is a sight of its own, and nobody waits for it.
    if (rest) return visit(null);
    // It answers at once, and saves the photograph after that. Until it has, it takes no other order.
    const before = lapses;
    while (lapses === before) {
      const plan = await getImagingPlan().catch(() => getNight().alone ?? getNight().plan);
      setNight({ plan: planOf(plan) });
      if (!planActive(plan)) break;
      await new Promise((again) => setTimeout(again, 500));
    }
  } else if (running(getNight())?.bare != null) await endPlain("hand");
  else await change(deleteImagingRun, imaging);
  visit(null);
};

/** It is on its way to be put away. The console goes on with that whatever it is told, except for Stop. */
async function stopResting() {
  if (moving(getNight())) await change(postStop);
  await endRun();
}

/** End it and stay on its target. A list lets go of that at its end, also one of a single target. A photograph doesn't. */
async function endHere() {
  const n = getNight();
  const held = (planActive(n.alone) || planActive(n.plan)) && holding(n);
  const order = orders();
  await endRun();
  if (held) await order(() => postTrack(true), session).catch(() => {});
}

async function carryOn(anyway: boolean) {
  await goOn(anyway);
  visit(null);
}

/** Nobody presses Stop for nothing: without an answer by then, the page says so and asks again. */
const SLOW_MS = 2000;
/** The console gives the mount two seconds. Without a word long after that, this Stop is lost and the next one goes out. */
const HEARD_MS = 6000;
/** How long a Stop that was not heard is worth sending again. By then any move has come to its own end. */
const STUBBORN_MS = 60_000;

/** Stop the motors. Always allowed, never waits for anything else, and never taken for done until it is. */
export async function halt() {
  halts += 1;
  steps = [];
  bound(null);
  drop();
  gone();
  const [mine, since, began] = [halts, given, performance.now()];
  /** Pressed again, that one sees to it. Told to go somewhere since, nobody wants it any more. */
  const over = () => mine !== halts || since !== given;
  const doubt = (what: string | null) =>
    over() || set({ doubt: what && `${what} If it keeps moving, use the switch on the mount.` });
  set({ refusal: null, question: null });
  const slow = setTimeout(() => doubt("No answer yet."), SLOW_MS);
  for (let first = true; ; first = false) {
    const said = say();
    // A plain stack does not notice that the telescope stands still. Stop is on its way before that is seen to.
    if (first) void endPlain("hand").catch(() => {});
    const trouble = await said;
    clearTimeout(slow);
    doubt(trouble);
    if (over() || trouble == null || performance.now() - began > STUBBORN_MS) return;
    await new Promise((again) => setTimeout(again, 1000));
    // Seen at rest since, it has done what it was for.
    if (over() || doing.doubt == null) return;
  }
}

/** Say Stop once. Null when the mount has taken it, else what came of it. */
async function say(): Promise<string | null> {
  try {
    const { acknowledged } = await change(() => postStop(AbortSignal.timeout(HEARD_MS)));
    // The console has stopped, but the telescope's own computer did not answer it.
    return acknowledged === false ? "The mount didn't confirm." : null;
  } catch {
    return "Stop did not get through.";
  }
}

/** The mount has been seen at rest since. */
export const settle = () => set({ doubt: null });

/** The small steps still to be made, the one under way first. */
let steps: { way: NudgeDirection; step: NudgeStep }[] = [];
/** More than a hand asks for in one go, each way. */
const MOST_STEPS = 5;
const BACK: Record<NudgeDirection, NudgeDirection> = { up: "down", down: "up", left: "right", right: "left" };
/** The arrows with steps still to come: they are lit until those are made. */
const ways = () => [...new Set(steps.map((s) => s.way))];
/** A step takes the mount two or three seconds. The first one of a row can have longer to wait. */
const [FIRST_MS, NEXT_MS] = [2000, 5000];

/** The arrows have left the screen: a step still waiting for the mount is not made behind someone's back. */
export const putAwayArrows = () => {
  steps = [];
};

/**
 * A step goes past its place and comes back, to take up the slack. While nothing is followed the sky has drifted on
 * meanwhile, by more than a small step is long, and goes on drifting. So the spot is held first: then what was in the
 * eyepiece is back in it once the step is made, and stays. Where the console will not have that, a step is better than
 * none.
 */
async function takeHold(order: Order) {
  const f = getNight();
  if (holding(f) || pushOnly(f)) return;
  try {
    await order(() => answered("nudge", postTrack(true, true)), session);
    setNight({ heldHere: getNight().now });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
  }
}

/**
 * One small step for each tap, made in turn. Whoever turns back has gone far enough, so what was still to come that
 * way is not made. Right after a long move the mount is taking up its slack, and the step waits for it.
 */
export async function nudge(way: NudgeDirection, step: NudgeStep) {
  // The one under way can't be taken back.
  for (let i = steps.length - 1; i > 0; i -= 1) if (steps[i]!.way === BACK[way]) steps.splice(i, 1);
  if (steps.filter((s) => s.way === way).length < MOST_STEPS) steps.push({ way, step });
  set({ nudge: ways(), refusal: null });
  if (steps.length !== 1) return;
  const mine = steps;
  const order = orders(() => steps === mine);
  try {
    for (let first = true; mine[0] != null; first = false) {
      const { way, step } = mine[0];
      const slow = setTimeout(() => set({ note: "Waiting for the mount to settle." }), first ? FIRST_MS : NEXT_MS);
      try {
        if (first) await takeHold(order);
        await order(() => answered("nudge", postNudge(way, step, "mount")));
      } finally {
        clearTimeout(slow);
        set({ note: null });
      }
      mine.shift();
      set({ nudge: ways() });
    }
  } catch (error) {
    if (steps === mine) steps = [];
    if (error instanceof Halted) return;
    const words = why(error);
    refuse(error instanceof ApiError && words === error.message ? unheld(words) : words);
  } finally {
    // Unless another row has begun since.
    if (steps.length === 0) set({ nudge: [] });
  }
}

export const MOVED_ON = "That star has moved on. Tap it again";
/** The star in the middle of the eyepiece is this one in the finder's picture. */
export const lineUp = (frame: number, x: number, y: number) =>
  run("aim", async () => {
    try {
      await change(() => setAim(frame, x, y), session);
    } catch (error) {
      // Its picture is gone, or the star is: either way the answer is to tap again.
      if (!(error instanceof ApiError)) throw error;
      setUi({ tapped: null });
      throw new ApiError(MOVED_ON);
    }
  });

// ---------------------------------------------------------------- the finder's screws

/** The lining up that was begun on this phone, by when that was. */
let ours: number | null = null;

/** Nothing may be followed meanwhile, and a move that is under way comes to its end first. */
async function beginLining() {
  await letGo();
  await still();
  const { track, target } = getNight().session ?? {};
  if (track?.wanted === true) await change(() => postTrack(false), session);
  try {
    ours = (await change(postImagingAlign, imaging)).align?.since ?? null;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    // Somebody has begun it on another phone or in the chat a moment ago, and it goes on.
    if (!/already running/i.test(error.message)) {
      // It has been let go of for nothing, and is still where it was.
      const here = track?.push != null || track?.target?.id !== target?.id;
      if (track?.wanted === true) await orders()(() => postTrack(true, here || undefined), session).catch(() => {});
      throw new ApiError(whyNot(error.message) ?? error.message);
    }
    await change(getImaging, imaging);
  }
  showLining();
}

/** With the finder's picture, once. Begun again from there it is on show already. */
const showLining = () => {
  if (getUi().over.at(-1) !== "finderline") open("finderline");
};

const stopLining = async () => void (await change(deleteImagingAlign, imaging));

/** Turn the finder's screws until it looks where the camera does. One that is under way is only shown. */
export const lineUpFinder = () => act("finderline.start");

/**
 * Done with it, whoever began it. If that doesn't get through it goes on, and stays on the screen. Only while the
 * telescope is out of reach is there nothing to stay for: what can be done about that is behind it.
 */
export async function doneLining() {
  const n = getNight();
  if (!n.online || liningUp(n) == null || (await act("finderline.stop"))) close();
}

/**
 * Its sheet has gone by another way than Done. It has the camera until somebody stops it, and whoever began it here has
 * just turned away from it. One that was begun elsewhere may still have a hand on the screws.
 */
export function leftLining() {
  const n = getNight();
  if (n.online && ours != null && liningUp(n)?.since === ours) void act("finderline.stop");
}

// ---------------------------------------------------------------- darks and flats

/** Go to them, and find there what has just been taken, or what is missing. */
export function toDarks() {
  setUi({ side: null });
  visit("darks");
}

/** Take some. While a photograph is under way that is offered nowhere: the telescope has to be covered first. */
async function takeSet(take: () => Promise<ImagingCalibration>) {
  await letGo();
  await sendAhead();
  await change(take, calibration);
  visit("darks");
}

/** Set the camera to photos of another length to take darks for those, and keep in mind what it was set to. */
async function forLength(exposure_ms: number) {
  const was = getNight().imaging?.settings?.exposure_ms;
  await change(() => putImagingSettings({ ...getNight().imaging?.ahead, exposure_ms }), imaging);
  setUi({ before: was != null ? { was, is: exposure_ms } : null });
}

/** The console wants a name with every set of flats, and goes by which are the newest. So the day will do: 2026-12-23. */
function today(): string {
  const day = new Date(getNight().now * 1000);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

/**
 * Those that the photos use now, or that are on show although none does any more. The ones before them come back into
 * use, if there are any that suit.
 */
function remove(side: Side) {
  const { imaging: v, now } = getNight();
  const pick = side === "dark" ? darkFor : flatFor;
  const it = v != null ? (pick(v) ?? (side === "flat" ? asideFor(v) : null)) : null;
  if (v?.calibration == null || it == null) return;
  const masters = v.calibration.masters.filter((m) => m !== it);
  const older = pick({ ...v, calibration: { masters } });
  ask({
    title: `Remove these ${side}s?`,
    line:
      older != null
        ? `The photos go back to the ones from ${whenKept(older.made_at, now)}.`
        : `The photos go ${it.set_aside ? "without them already" : "without until there are new ones"}.`,
    yes: "Remove them",
    no: "Keep them",
    go: () => run("set", async () => void (await change(() => deleteCalibration(it.id), calibration))),
    open: (n) => n.imaging?.calibration?.masters.some((m) => m.id === it.id) === true,
  });
}

// ---------------------------------------------------------------- everything with a plain button

async function focus() {
  await hold();
  await beginFocus();
  visit(null);
}

/** Leave a target, and have it as it was where that is refused: the console has the new one by then. */
async function leave(target: Target, go: () => Promise<void>) {
  try {
    await go();
  } catch (error) {
    await putSession({ target: exactly(target) }).catch(() => {});
    throw error;
  }
}

/** Focus one degree beside the bright nebula that the telescope is on. That begins by itself once it is there. */
async function focusBeside() {
  const n = getNight();
  const target = n.session?.target;
  if (target == null) return;
  const name = exactly(target);
  await leave(target, () => go(northOf(wholeOf(n, name)), () => visit(null)));
  // Whatever leads back to it leads to how it was framed, on whichever phone that was. A panel is only a part of it.
  const panel = n.plan?.items.some((i) => i.name === name && i.panel != null);
  if (!panel) setUi({ framings: framing(getUi().framings, name, n.now) });
  focusThere(() => void run("focus.start", focus));
}

/** And back to it, as it was framed. */
async function focusBack() {
  const { session, now } = getNight();
  const [place, target] = [session?.target, besideWhich(session?.target)];
  if (place == null || target == null) return;
  await leave(place, () => goThere(asFramed(getUi().framings, target, now) ?? target));
}

/** How long to photograph when nobody has said: as long as the last one was asked for, or two hours. */
function usual(last: ImagingRun | null | undefined): number {
  const [{ seconds, until, bare }, { imaging: view }] = [getUi(), getNight()];
  // What was picked here says nothing about one that somebody else has asked for.
  const mine = last == null || last.id === bare?.id || begunHere(last);
  if (seconds === undefined || !mine)
    return last?.settings.duration_s ?? (view != null ? cutDown(view, bare)?.seconds : null) ?? 7200;
  const left = until != null ? until - getNight().now : 0;
  return seconds ?? (left > 0 ? duration(left) : LONGEST_S);
}

/** Photograph what was photographed last, or is chosen, the same way again. */
async function shootAgain() {
  const last = getNight().imaging?.run;
  const seconds = usual(last);
  // A bare spot can only be gone on with while the telescope is still on it.
  const spot = last?.bare != null && framed(last.target.name)?.of === null;
  if (spot && (last.bare?.on == null || followed(getNight()) !== last.bare.on)) return visit("choose");
  if (spot || (seconds <= PLAIN_S && standsOn(getNight()))) {
    await stackHere(spot ? last.settings.duration_s : seconds);
    return visit(null);
  }
  const order = orders();
  // Let go of since, the last one's target is still the one that is meant.
  if (chosen() == null) {
    if (last == null) return visit("choose");
    await putSession({ target: last.target.name });
  }
  const keep = last?.settings.keep_subs ?? getUi().keep;
  await askFor({ seconds, keep, away: awayAgain(seconds) }, order);
  visit(null);
}

/** Told to follow the sky, it takes so long until the stars stand still in the picture. */
const STEADY_S = 3;
/** The last one put the telescope away at its end, and so does the next, unless a number of hours was picked since. */
function awayAgain(seconds: number): PlanShare | undefined {
  const item = getNight().alone?.items[0];
  if (item == null || getUi().seconds != null) return undefined;
  if (item.subs != null) return { subs: item.subs };
  return seconds >= LONGEST_S ? { until_set: true } : { duration_s: Math.max(LEAST_S, duration(seconds)) };
}

/** `same`: with what the console still has of it, and nothing taken again that has had its time without a picture. */
async function nightOn(same = false) {
  const n = getNight();
  const { plan } = n;
  // With something changed about it, or a target to take again, it is another list. That is begun on its own page.
  const goesOn = leftOver(n) || (same && !mine(n) && plan?.items.some((i) => !i.done));
  if (unfinished(plan, n.now) && !goesOn) return visit("night");
  const order = orders();
  await still();
  await setGoing(order, true);
  visit(null);
}

/**
 * End what the list is at, without a word about the others: what is missing stays on it. The telescope stays where it is
 * and the camera stays cold. `then` is what somebody wants to do before it goes on, and `end` how it is ended for that.
 */
function holdUp(next: string, line: string, then: () => void, end = () => endRun()) {
  const f = getNight();
  const current = running(f);
  const go = () => void first("plan.hold", end, then);
  // Between two photographs nothing is lost by it. The order that led here has to be over first.
  if (current == null) return void setTimeout(go);
  const got = current.subs.stacked;
  const name = capital(runName(f, current));
  const whose = isPanel(f, current) ? "This panel" : name;
  const light = stackOf(f)?.exposure_s ?? 0;
  ask({
    title: next,
    line: `${got > 0 ? `${whose}'s picture ends here with ${light >= 60 ? span(light) : count(got, "photo")} and is kept.` : `${name} has no photo yet.`} ${line}`,
    yes: next.replace(/\?$/, ""),
    no: "Keep going",
    go,
    // What it costs is said of this one. Once the list has gone on to the next, that is no longer so.
    open: (n) => running(n)?.id === current.id,
  });
}

async function stopFocusing() {
  // First, or the page is off to the next step for a moment.
  visit("focus");
  await endFocus();
}

const DEEDS: Record<Deed, () => Promise<void> | void> = {
  "go.start": () => visit("start"),
  "go.focus": () => visit("focus"),
  "go.align": () => visit("align"),
  "go.choose": () => visit("choose"),
  "go.look": () => visit("look"),
  "go.night": () => visit("night"),
  "go.shoot": () => visit(null),
  "go.darks": () => {
    setUi({ side: "dark" });
    visit("darks");
  },
  "go.flats": () => {
    setUi({ side: "flat" });
    visit("darks");
  },
  retry: () => location.reload(),

  "focus.start": () => {
    // In its own pause for focus a photograph lends the camera. At any other time it has to end first.
    const f = getNight();
    if (paused(f)) seeToIt();
    // Somebody has begun it already, on another phone or in the chat.
    if (focusing(f, false) != null) return visit(null);
    if (paused(f) || !engaged(f)) return focus();
    const go = () => void run("focus.start", focus);
    // The star to focus on would drift off if the telescope let go of its target with that.
    if (!planned(f) || resting(f))
      return guarded(taking(f) || collimating(f) ? "Focus the camera" : "Focus again", go, endHere);
    // Done with the focuser, a night's list goes on by itself: see `focus.finish`.
    const resume = () => {
      const { ended } = getNight().plan ?? {};
      if (ended != null) noteResume(ended.at);
      go();
    };
    holdUp("Focus again?", "After that the night goes on.", resume, endHere);
  },
  "focus.another": async () => void (await change(() => postImagingFocusPick({}), imaging)),
  "focus.stop": stopFocusing,
  // Only from there a night that was held up for it goes on. Whoever stops before may be off to take the cover away.
  "focus.finish": async () => {
    const on = () => nightOn(true);
    // The camera looks over the whole field first. By then the phone may be in a pocket, and cut off.
    const before = halts;
    if (resuming(getNight())) goesAfter(() => doing.busy == null && (void run("plan.on", on), true));
    await stopFocusing();
    if (halts === before && resuming(getNight())) await on();
    gone();
  },
  "focus.skip": async () => {
    await change(
      () => postSetupStep("imaging_focus", "skip"),
      (setup) => ({ setup }),
    );
    visit(null);
  },
  "focus.keep": () => {
    keepFocus();
    begin(getNight().now);
    visit(null);
  },
  "focus.beside": focusBeside,
  "focus.back": focusBack,
  "finder.start": async () => {
    await beginFinder();
    visit("align");
  },
  "finder.finish": endFinder,

  "finderline.start": () => {
    const f = getNight();
    if (liningUp(f) != null) return showLining();
    if (engaged(f)) return guarded("Line up the finder", () => void run("finderline.start", beginLining));
    return beginLining();
  },
  "finderline.stop": stopLining,

  "align.skip": async () => {
    await change(
      () => postSetupStep("line_up", "skip"),
      (setup) => ({ setup }),
    );
    visit(null);
  },
  "align.swing": () =>
    ask({
      title: "Swing across the sky?",
      line: "The telescope turns about a quarter of the way round, looks, and learns how its base leans. Clear the space around it first.",
      yes: "Swing",
      no: "Not now",
      go: () =>
        run("align.swing", async () => {
          const order = orders();
          // It turns away from whatever it was following.
          if (getNight().session?.track?.wanted) await change(() => postTrack(false), session);
          await order(() => postMotion("/api/model/second-sync"));
          // On its way now, and the page shows that, with its Stop.
          close();
          visit(null);
        }),
    }),

  "move.again": async () => {
    await goAgain(goingTo(getNight()));
    follow();
    onItsWay();
  },
  "track.on": async () => void (await orders()(() => postTrack(true), session)),
  "track.off": async () => {
    await change(() => postTrack(false), session);
    const f = getNight();
    // Whoever is at the eyepiece stays there: what it was on is in there for a while yet.
    if (!camera(f) && stageNow(f, finderAid(f)) !== "look") visit("look");
  },
  "track.here": holdHere,
  "track.back": async () => {
    // To what it was on, whatever has been chosen since.
    const n = getNight();
    await goAgain(n.session?.track?.wanted ? held(n) : goingTo(n));
    onItsWay();
  },
  "push.end": () => {
    headFor(null);
    visit(camera(getNight()) ? "aim" : "look");
  },

  "go.aim": () => void toViewfinder(),
  "frame.look": () => {
    visit("aim");
    // One that is on its way already will do.
    return getNight().aiming == null ? look({ orders }) : undefined;
  },
  "frame.back": () => setUi({ dragged: null }),
  "frame.move": moveThere,
  "frame.middle": middleAgain,
  "frame.hold": async () => {
    visit("aim");
    await holdHere();
    // What the last photo shows has drifted on since.
    look({ orders, wait: STEADY_S }).catch(() => {});
  },
  "frame.spot": () => shootSpot({ seconds: usual(undefined), keep: getUi().keep }),
  "frame.longer": async () => {
    visit("aim");
    const photo = photoOn(getNight(), null);
    const seconds = photo && longer(getNight(), photo);
    if (seconds == null) return;
    await setTo({ exposure_ms: seconds * 1000 });
    await look({ orders });
  },

  "run.start": () => {
    const f = getNight();
    const name = calledHere(f, f.session?.target ?? f.imaging?.run?.target);
    return taking(f) || collimating(f)
      ? guarded(`Photograph ${name}`, () => void run("run.start", shootAgain))
      : shootAgain();
  },
  "run.end": () => {
    const f = getNight();
    const current = running(f);
    if (planned(f)) {
      const end = (rest: boolean) => () => run("run.end", () => endRun(rest));
      const away = f.plan?.rest_at_end !== false;
      return ask({
        title: "End the night?",
        line: `${planEnds(f, current)}${away ? "." : ", and the telescope stays where it is."}`,
        yes: away ? "End it and put the telescope away" : "End the night",
        ...(away && { also: { label: "End it and leave the telescope here", go: end(false) } }),
        no: "Keep going",
        go: end(away),
        open: under(f),
      });
    }
    if (current == null) return;
    const got = current.subs.stacked;
    if (got === 0 && savedBefore(f) == null) return endHere();
    ask({
      title: `End ${runName(f, current)} now?`,
      line: got > 0 ? `${count(got, "photo")} ${got === 1 ? "is" : "are"} stacked and will be saved.` : SAVED,
      yes: got > 0 ? "End and save" : "End it",
      no: "Keep going",
      go: () => run("run.end", endHere),
      open: under(f),
    });
  },
  "run.longer": () =>
    running(getNight()) != null ? guarded("Longer photos", () => void run("run.longer", longerPhotos)) : longerPhotos(),
  "run.recheck": () => carryOn(false),
  "run.anyway": () => carryOn(true),
  "plan.on": () => {
    if (taking(getNight()) || collimating(getNight()))
      return guarded(CARRY_ON, () => void run("plan.on", () => nightOn()));
    return nightOn();
  },
  "plan.change": () =>
    holdUp("Change the list?", "What is missing goes back on the list.", () => {
      // Its own screen has just said that it is over. Whoever looks at another step is to know that it waits.
      setUi({ held: getNight().plan?.night?.end ?? null, seen: null });
      visit("night");
    }),
  // Whoever is done for tonight needs neither.
  "night.close": async () => {
    if (getNight().session?.track?.wanted) await change(() => postTrack(false), session);
    if (chilliness(getNight()) != null) await change(() => putImagingSettings({ cooler_on: false }), imaging);
    noteClosed();
  },
  // Of this list alone. Another night's photos are kept as before.
  "night.trim": () => relist(listed(getNight()).map((w) => ({ ...w, keep: false }))),

  "collimate.start": () => {
    const f = getNight();
    // Somebody has begun it already, on another phone or in the chat.
    if (collimating(f)) return visit("collimate");
    if (engaged(f)) return guarded("Check collimation", () => void run("collimate.start", beginCollimating));
    return beginCollimating();
  },
  "collimate.stop": async () => {
    // Whoever ends it here stays to read what it came to.
    visit("collimate");
    await stopCollimating();
  },

  "darks.take": () => takeSet(() => postCalibrationDarks(PHOTOS)),
  "darks.anyway": () => takeSet(() => postCalibrationDarks(PHOTOS, true)),
  "darks.match": async () => {
    const [last, { before }] = [lastLength(getNight()), getUi()];
    if (last != null) return forLength(last);
    if (before == null) return;
    await forLength(before.was);
    // Back where it was, it has nowhere to go back to.
    setUi({ before: null });
  },
  "darks.remove": () => remove("dark"),
  "flats.take": () => takeSet(() => postCalibrationFlats(PHOTOS, today())),
  "flats.darks": () => takeSet(() => postCalibrationFlatDarks()),
  "flats.anyway": () => takeSet(() => postCalibrationFlatDarks(true)),
  "flats.back": async () => {
    const { imaging: v } = getNight();
    const back = v != null ? setBack(v, getUi().alike) : null;
    if (back != null) await change(() => putImagingSettings(back), imaging);
  },
  "flats.drop": () => {
    const set = uncovered(getNight());
    if (set == null) return;
    ask({
      title: "Drop these flats?",
      line: `All ${set.taken} are lost, and it takes the same even light to get them again.`,
      yes: "Drop them",
      no: "Keep them",
      go: () => run("set.stop", async () => void (await change(() => deleteCalibration(set.id), calibration))),
      open: (n) => uncovered(n)?.id === set.id,
    });
  },
  "flats.remove": () => remove("flat"),
  "set.stop": () => {
    const set = taking(getNight());
    if (set == null) return;
    // Mostly the cover was forgotten, and then there is nothing to lose yet.
    return set.taken > 0 ? askToStop(set, "Stop taking them") : stopSet(set);
  },

  "camera.cool": async () => {
    const at = getNight().imaging?.settings?.set_temp_c ?? -10;
    await change(() => putImagingSettings({ cooler_on: true, set_temp_c: at }), imaging);
  },
  // As cold as it gets tonight, or as warm.
  "camera.stay": async () => {
    const now = getNight().imaging?.status?.temp_c;
    if (now != null) await change(() => putImagingSettings({ cooler_on: true, set_temp_c: Math.round(now) }), imaging);
  },

  "optics.changed": changedOptics,
  "finder.auto": async () => {
    for (const { setting } of byHand(getNight())) await change(() => deleteOverride(setting));
  },
  "mount.byhand": async () => {
    await change(
      () => postSetupStep("equipment", "push_to_only"),
      (setup) => ({ setup }),
    );
  },
  "mount.moved": () =>
    ask({
      title: "Was the base moved or levelled?",
      line: "It forgets where it was pointing and finds itself again in a few seconds. Pushing the tube is no reason.",
      yes: "Start over",
      no: "No",
      go: () => run("mount.moved", startOver),
    }),
};

export const act = (deed: Deed) => run(deed, async () => void (await DEEDS[deed]()));

// ---------------------------------------------------------------- what is plugged in besides the cameras and the mount

type Told = ReturnType<typeof deleteAccessory>;
const written = (write: () => Told) => change(write, (list) => ({ accessories: accessoriesOf(list) }));

/** Somebody has looked at a new accessory. Nobody gave that as an order: no button waits for it, and no refusal is said. */
export const noteSeen = (id: string) => written(() => putAccessory(id, { seen: true })).catch(() => {});

/**
 * An order to the dew heaters. It has nothing to do with what the telescope is at, so no other button of the page waits
 * for it, and it may take its time. Whoever has gone on meanwhile is told whose refusal it is.
 */
async function toHeaters(write: () => Told): Promise<void> {
  set({ refusal: null });
  try {
    await written(write);
  } catch (error) {
    const words = sentence(why(error));
    refuse(getUi().over.at(-1) === "dew" ? words : `Dew heaters: ${words}`);
  }
}
/** What each of these sockets warms. An empty name is for one that nothing hangs on. */
export const nameSockets = (id: string, names: Record<string, string>) => toHeaters(() => putAccessory(id, { names }));
/** Nothing is said about them until tomorrow, or it is again after all. */
export const heatersTonight = (id: string, tonight: boolean) => toHeaters(() => putAccessory(id, { tonight }));
/** By hand or by itself. Until it is answered nobody can tell what the box does. */
export const setHeat = (id: string, heat: Heat) => toHeaters(() => putAccessoryHeat(id, heat));
export const tryHeaters = (id: string) => toHeaters(() => postAccessoryUse(id));
export const forgetHeaters = (id: string) => toHeaters(() => deleteAccessory(id));

/** Answer the open question with yes. */
export function yes() {
  const question = doing.question;
  set({ question: null });
  question?.go();
}

/** Answer it with the other yes. */
export function also() {
  const question = doing.question;
  set({ question: null });
  question?.also?.go();
}
