// The page's one copy of the night. It asks the console the same few questions in turn,
// faster while something is happening, and stops while nobody is looking. The Raspberry Pi
// has a telescope to run: no question goes out before the last one was answered.
import { useSyncExternalStore } from "react";
import {
  ApiError,
  deleteFinderFocus,
  planActive,
  postFinderFocus,
  type Accessory,
  type FinderFocus,
  type ImagingView,
  type LiveReport,
  type MosaicAnswer,
  type ObservingSession,
  type PlanView,
  type SetupView,
  type StatusView,
} from "./api";
import { asOne } from "./alone";
import { grown, noted, ownRun, withPlain, type Bare } from "./bare";
import { chilled, paced } from "./darks";
import { asAsked, lastSeen } from "./each";
import { carriedOver, looked, searched, UNSEARCHED } from "./faint";
import { lined, liningUp } from "./finderline";
import { recalled } from "./finished";
import { passedPicture, whosePicture, witnessed } from "./done";
import { seen, waits } from "./during";
import { drifting, gearUp, keptCold } from "./gear";
import { keptOf } from "./got";
import {
  atWork,
  camera,
  collimating,
  focusing,
  holding,
  moving,
  planning,
  running,
  slips,
  step,
  stirring,
  taking,
  wholeOf,
  type Facts,
} from "./guide";
import { looking } from "./lastlook";
import { goesOn, LIST, SHOT } from "./pause";
import { getPlace, remember, remembered, store, stored } from "./place";
import { leading } from "./push";
import { filled } from "./recording";
import { byConsole, byPicture, matches, measured, settling, unfit, UNTURNED, type Turned } from "./soft";
import { swung } from "./swing";
import { getUi, setUi } from "./ui";
import { upright, type Up } from "./upright";
import {
  inFlight,
  matching,
  photos,
  trip,
  UNSEEN as NO_PHOTOS,
  type Aiming,
  type Photos,
  type Trip,
} from "./viewfinder";
import { beenOn, type Been } from "./been";
import { photoByPhoto, UNSEEN } from "./width";

export interface Night extends Facts {
  finder: FinderFocus | null;
  /** How mosaics would lie, by the question that was asked: the latest comes last. */
  laid: Record<string, MosaicAnswer>;
  finderTurned: Turned;
  relit: "shorter" | "longer" | null;
  live: LiveReport | null;
  matched: number | null;
  /** The stars in the finder picture on show, and its frame: what a tap on that picture is about. */
  stars: { frame: number; at: [number, number][] } | null;
  /** Which way is up in that picture. */
  up: Up;
  /** False when the console wants this device paired again. */
  paired: boolean;
  /** Too many wrong codes were typed on this device, and for a minute the console answers it nothing. */
  locked: boolean;
  /** Widths of the far-out star this phone has measured in the current focusing, sensor pixels. */
  rings: number[];
  /** How wide the star in the close-up on show looks, in sensor pixels. */
  looks: number | null;
  /** When the pause that was last carried on from would have ended: the next one is another. */
  answered: number;
  /** The camera's newest photo, and whether the telescope has moved since. */
  photos: Photos;
  /** What this page is having the camera do for its viewfinder, or null while that is nothing. */
  aiming: Aiming | null;
  trip: Trip | null;
  /** What the telescope has been on tonight. */
  been: Been;
}

let night: Night = {
  online: true,
  now: Date.now() / 1000,
  setup: null,
  status: null,
  session: null,
  imaging: null,
  plan: null,
  accessories: null,
  finder: null,
  laid: {},
  finderTurned: UNTURNED,
  relit: null,
  live: null,
  matched: null,
  stars: null,
  // Nought where this phone has never seen it: the console's own number is never as round as that.
  up: { deg: remembered("finder.up") || null, other: false },
  paired: true,
  locked: false,
  rings: [],
  search: UNSEARCHED,
  looks: null,
  answered: 0,
  photos: NO_PHOTOS,
  aiming: null,
  trip: null,
  been: stored("finder.been") ?? {},
  asItWas: remembered("finder.focus"),
  closed: remembered("finder.closed"),
  resume: remembered("finder.resume"),
  again: remembered("finder.again"),
  cooled: stored("finder.cooled"),
  kept: stored("finder.kept") ?? [],
  sharp: remembered("finder.sharp"),
  toward: stored("finder.toward"),
  whose: stored("finder.whose"),
  passed: stored("finder.passed"),
};

const watchers = new Set<() => void>();
export const subscribe = (watcher: () => void) => {
  watchers.add(watcher);
  return () => watchers.delete(watcher);
};

export const getNight = () => night;
export const useNight = () => useSyncExternalStore(subscribe, getNight);

export function setNight(change: Partial<Night>) {
  night = { ...night, ...change };
  // Either answer can make a photograph of a list of one, or no longer one.
  if (change.imaging !== undefined || change.plan !== undefined) {
    night = { ...night, ...asOne(night, change.plan !== undefined ? change.plan : (night.alone ?? night.plan)) };
    const whose = whosePicture(night.whose, night);
    // A phone may open the page anew just when a list has gone on, and then the console names the next run alone.
    if (whose != null && whose.of !== night.whose?.of) store("finder.whose", whose);
    night = { ...night, whose };
    const passed = passedPicture(night.passed, night);
    if (passed !== (night.passed ?? null)) store("finder.passed", passed);
    night = { ...night, passed };
    const [before, { plan }] = [night.kept ?? [], night];
    const kept = plan != null ? keptOf(before, plan, night.now) : before;
    if (kept !== before) store("finder.kept", kept);
    night = { ...night, kept };
  }
  // Whatever the answer was to, there may be another photo in it, or a telescope that has moved.
  if (change.session != null || change.imaging != null)
    night = { ...night, photos: photos(night.photos, night), trip: trip(night.trip, night) };
  if (change.session != null) {
    const been = beenOn(night.been, night);
    if (been !== night.been) store("finder.been", been);
    night = { ...night, been };
  }
  for (const watcher of watchers) watcher();
}

/** An earlier night's focus will do tonight. The console has no word for it: it counts that one as done anyway. */
export function keepFocus() {
  setNight({ asItWas: night.now });
  remember("finder.focus", night.now);
}

/** Somebody is done for tonight: nothing is followed any more, and the camera may get warm. */
export function noteClosed() {
  setNight({ closed: night.now });
  remember("finder.closed", night.now);
}

/** The list that has just ended goes on once the camera is focused. */
export function noteResume(ended: number) {
  setNight({ resume: ended });
  remember("finder.resume", ended);
}

/** The cooler was switched on again here for what is about to be photographed, or somebody has switched it off. */
export function noteCooler(on: boolean) {
  setNight(on ? { again: night.now } : { cooled: null });
  if (on) remember("finder.again", night.now);
  else store("finder.cooled", null);
}

/** This phone has seen the focusing that began then come to its best, go past it and come back. */
export function keepSharp(since: number) {
  setNight({ sharp: since });
  remember("finder.sharp", since);
}

/** Somebody pushes the telescope there by hand from now on, or, without a target, wherever they like. */
export function headFor(id: string | null) {
  const toward = id != null ? { id, at: night.now } : null;
  setNight({ toward });
  store("finder.toward", toward);
}

/** What the console says of its night plan. None is an answer too. */
export const planOf = (body: unknown): PlanView | null =>
  Array.isArray((body as PlanView | null)?.items) ? recalled(body as PlanView) : null;

/** What it says of the accessories. A console from before them has none. */
export const accessoriesOf = (body: unknown): Accessory[] => {
  const { accessories } = (body ?? {}) as { accessories?: Accessory[] };
  return Array.isArray(accessories) ? accessories : [];
};

/** The console answers this phone. Without that, what is known is only how things were. */
export const known = (n: Night) => n.online && n.paired && !n.locked;

/** The finder camera's own focuser is being turned. */
export const finderAid = (n: Night) => n.finder?.state === "running";

interface Question {
  path: string | (() => string);
  /** Milliseconds until it is asked again, or null while it need not be asked. */
  every: (n: Night) => number | null;
  take: (body: unknown) => Partial<Night>;
  /** What it means where the console has no answer to that. */
  none?: Partial<Night>;
}

const active = (n: Night) => {
  const aid = n.imaging?.focus?.aid;
  return (
    running(n) != null ||
    (aid != null && aid.state !== "ended") ||
    n.imaging?.stack?.state === "stacking" ||
    taking(n) != null ||
    liningUp(n) != null
  );
};
/** A photo that somebody waits for is on its way, or being matched. Half a second would seem like three. */
const soon = (n: Night) =>
  focusing(n, false) != null ||
  collimating(n) ||
  inFlight(n.imaging) != null ||
  matching(n.imaging) ||
  (n.aiming != null && n.aiming.step !== "stand");
const waking = (n: Night) => n.setup == null || !gearUp(n) || Object.keys(n.missed ?? {}).length > 0;

/** Something other than the sky keeps the finder camera from its stars: a hand on its focuser, a cover, a move. */
const blinded = (n: Night) =>
  finderAid(n) ||
  n.relit != null ||
  taking(n) != null ||
  stirring(n) ||
  (n.session?.mount?.moving === true && !holding(n));

/** Someone has tonight's list in front of them, and it may be changed in the chat meanwhile. */
const reading = () => ["add", "night"].includes(getPlace().stage ?? "");

const SETUP: Question = {
  path: "/api/setup",
  every: (n) => (waking(n) ? 1500 : 4000),
  take: (body) => ({ setup: (body as { setup: SetupView | null }).setup }),
};

const PLAN: Question = {
  path: "/api/imaging/plan",
  // On a night with an eyepiece too: a list that the chat has left on begins to photograph all the same.
  every: (n) =>
    planning(n) != null || planActive(n.alone) || running(n)?.by === "plan" ? 2500 : reading() ? 3000 : 15_000,
  take: (body) => ({ plan: planOf(body) }),
};

const QUESTIONS: Question[] = [
  {
    path: "/api/session",
    every: (n) => (moving(n) || n.aiming != null ? 500 : 1000),
    take: (body) => {
      const session = body as ObservingSession;
      const now = session.time ?? Date.now() / 1000;
      // Until the first answer this phone's clock stands in for the console's, which may be a good way off.
      const first = night.session == null && night.missed != null;
      const toward = leading(night, session, now);
      if (toward !== night.toward) store("finder.toward", toward);
      return {
        session,
        now,
        toward,
        filling: filled(night.filling, session, now),
        ...(blinded({ ...night, session }) && { clearSince: now }),
        slips: slips(night.slips, session.goto),
        swing: swung(night.swing, { ...night, session }),
        ...(first && { missed: Object.fromEntries(Object.keys(night.missed!).map((key) => [key, now])) }),
      };
    },
  },
  {
    path: "/api/imaging",
    // A star being focused is worth every frame; an eyepiece night only needs to know the camera is off. Between two
    // of a night's photographs the next one is about to begin.
    every: (n) => (soon(n) ? 350 : active(n) || planning(n)?.state === "running" ? 1000 : camera(n) ? 3000 : 8000),
    take: (body) => {
      const view = body as ImagingView;
      const imaging = asSet(view);
      const { state, pause_ends_at: pause, target } = imaging.run ?? {};
      const same = state === "focus_pause" && (pause == null || pause === night.answered);
      const begun = { shot: remembered(SHOT), list: remembered(LIST) };
      star = photoByPhoto(star, imaging.focus?.aid);
      // Until the console has said what time it is, `now` is by this phone's own clock.
      const cooled = night.session != null ? keptCold(night, imaging) : night.cooled;
      if (cooled !== night.cooled) store("finder.cooled", cooled);
      return {
        imaging,
        carriedOn: night.carriedOn === true && same,
        goesOn: goesOn({ ...night, widths: star.widths }, imaging, wholeOf(night, target?.name ?? ""), begun),
        widths: star.widths,
        recent: seen(night.recent, imaging.stack),
        cooled,
        ...searched(night, view, imaging, holding(night)),
        look: looking({ ...night, imaging }),
        lined: lined(night.lined, imaging.align),
        // Until the console has said what time it is, `now` is by this phone's own clock.
        ...(night.session != null && {
          pace: paced(night.pace, imaging.calibration?.set, night.now),
          chilling: chilled(night.chilling, imaging, night.now),
          drift: drifting(night.drift, imaging, night.now),
          grown: grown(night.grown, imaging, night.now),
          waits: waits(night.waits, imaging.run, night.now),
          witness: witnessed(night.witness, { ...night, imaging }),
        }),
      };
    },
  },
  SETUP,
  {
    // It can say how far its clock is off only when it is told the time here.
    path: () => `/api/status?device_time=${(Date.now() / 1000).toFixed(3)}`,
    every: (n) => (waking(n) ? 1500 : 5000),
    take: (body) => {
      const view = body as { status?: StatusView } & StatusView;
      const status = view.status ?? view;
      const rows = status.groups.flatMap((g) => g.rows);
      // A part that the console has never seen has no row at all, and gets as long to wake as the others.
      const unseen = (step(night, "equipment")?.missing ?? []).filter((key) => !rows.some((r) => r.key === key));
      const down = [...rows.filter((r) => r.state === "down").map((r) => r.key), ...unseen];
      return { status, missed: Object.fromEntries(down.map((key) => [key, night.missed?.[key] ?? night.now])) };
    },
  },
  PLAN,
  {
    path: "/api/finder-camera/focus",
    // Somebody may begin it on another device, and this page is to know then.
    every: (n) => (finderAid(n) ? 700 : 4000),
    take: (body) => finderSays((body as { focus: FinderFocus | null }).focus),
  },
  {
    path: "/api/accessories",
    every: () => 5000,
    take: (body) => ({ accessories: accessoriesOf(body) }),
    none: { accessories: [] },
  },
];

/** Which of a night plan's photographs is on, if any. Of a list of one that is the console's own. */
function onPlan({ imaging }: Night): string | null {
  const run = imaging != null ? ownRun(imaging) : undefined;
  return run?.by === "plan" && run.state !== "ended" ? run.id : null;
}

const PATIENCE_MS = 5000;
/** This long without a word is a telescope out of reach. Less is Wi-Fi being Wi-Fi. */
const SILENCE_MS = 4000;
const timers = new Map<Question, number>();
const asking = new Set<Question>();
/** What has had an answer of any kind. */
const heard = new Set<Question>();
/** Each of them has. Before that, something that is on would be taken for something that is not. */
export const heardAll = () => QUESTIONS.every((q) => heard.has(q));
/** A page that has been closed asks nothing more. */
let open = false;
/** When the last change this page made was answered: an older answer would undo it on screen. */
let changedAt = 0;
export const lastChange = () => changedAt;
/** When the console was last heard from. */
let heardAt = performance.now();

const laying = new Set<string>();
/**
 * How a mosaic would lie (101 FR-023). True once the console has said it: without the frame or a list it says why not,
 * and then there is nothing to keep.
 */
export async function askLaid(path: string): Promise<boolean> {
  if (laying.has(path)) return false;
  laying.add(path);
  try {
    const response = await fetch(path, { signal: AbortSignal.timeout(PATIENCE_MS) });
    const said = (await response.json()) as Partial<MosaicAnswer> | null;
    if (!response.ok || !Array.isArray(said?.grid?.step_arcmin)) return false;
    // Put last, as the latest answer there is.
    const { [path]: _, ...rest } = night.laid;
    setNight({ laid: { ...rest, [path]: said as MosaicAnswer } });
    return true;
  } catch {
    return false;
  } finally {
    laying.delete(path);
  }
}

const sought = new Map<string, number>();
/** The same for a page that has nothing to show before the answer: asked for once, and again after a moment. */
export function soughtLaid(path: string) {
  const now = performance.now();
  if (night.laid[path] != null || now - (sought.get(path) ?? -Infinity) < 5000) return;
  sought.set(path, now);
  void askLaid(path);
}

async function ask(q: Question) {
  if (asking.has(q)) return;
  asking.add(q);
  clearTimeout(timers.get(q));
  const began = performance.now();
  try {
    const path = typeof q.path === "string" ? q.path : q.path();
    const response = await fetch(path, { signal: AbortSignal.timeout(PATIENCE_MS) });
    // A console that only answers that something is wrong with it is as good as gone.
    if (response.status >= 500) throw new Error(`${response.status}`);
    heardAt = performance.now();
    if (response.status === 401 || response.status === 403) setNight({ paired: false, locked: false });
    // Somebody has typed ten wrong codes on this device, and for a minute it is let in with none.
    else if (response.status === 429) setNight({ locked: true });
    else if (response.ok) {
      const body: unknown = await response.json();
      const [before, photo, first] = [focusing(night, false), onPlan(night), night.session == null];
      if (began >= changedAt) {
        heard.add(q);
        setNight({ ...q.take(body), online: true, paired: true, locked: false });
        // The camera's answer may have been quicker, and what a plain stack is of goes by what the telescope is on.
        if (first && night.session != null && night.imaging != null)
          noteBare(noted(night.imaging, getUi().bare, night));
      }
      expose();
      // The focuser has just been let go: what that came to stands in the list of steps.
      if (before != null && focusing(night, false) == null) void ask(SETUP);
      // Another photograph is on: the plan is at another place on its list.
      if (photo !== onPlan(night)) void ask(PLAN);
    }
    // It has nothing to say to that one, and that is an answer too.
    else {
      heard.add(q);
      if (q.none != null) setNight(q.none);
    }
  } catch {
    if (performance.now() - heardAt > SILENCE_MS && night.online) setNight({ online: false });
  } finally {
    asking.delete(q);
    next(q);
  }
}

function next(q: Question) {
  clearTimeout(timers.get(q));
  if (!open || document.hidden) return;
  const wait = q.every(night);
  if (wait != null)
    timers.set(
      q,
      window.setTimeout(() => void ask(q), night.online ? wait : 1500),
    );
}

let star = UNSEEN;

/** The console's answer as the rest of the page is to have it. */
export function asSet(view: ImagingView): ImagingView {
  const { bare: before } = getUi();
  const bare = noted(view, before, night);
  if (bare !== before) setUi({ bare });
  return withPlain(asMeant(view), bare, night);
}

/** What this phone keeps of a plain stack has changed, without a word from the console. */
export function noteBare(bare: Bare | null) {
  setUi({ bare });
  if (night.imaging != null) setNight({ imaging: withPlain(night.imaging, bare, night) });
}

/**
 * While the camera is being focused, takes darks or flats, checks the collimation, or the finder is lined up with it,
 * the console sets it as that needs. It lets nobody change it then, and puts it back at the end. What somebody set it to is what counts everywhere
 * else on the page.
 */
function asMeant(answer: ImagingView): ImagingView {
  const view = carriedOver(night, answer, holding(night));
  const set = atWork(view.calibration?.set);
  const aid = view.focus?.aid;
  const lining = view.align?.state === "running";
  const checking = view.collimation?.state === "running";
  const { last: before } = getUi();
  const last = lastSeen(view, before);
  if (last !== before) setUi({ last });
  if (view.settings == null || (set == null && !lining && !checking && (aid == null || aid.state === "ended")))
    return asAsked(view, last);
  const { settings = view.settings, ahead } = night.imaging ?? {};
  // Whoever opens the page in the middle of it can go by this at least.
  const known = set != null && (set.kind === "dark" || set.state === "search");
  return { ...view, ahead, settings: known ? { ...settings, exposure_ms: set.exposure_ms } : settings };
}

let ringsOf = { since: 0, frame: 0 };

let pictures = { star: "", two: [] as boolean[] };

/**
 * What the picture on show says of the star: how wide it looks, so the lines beside it touch its edges, and whether
 * the console is measuring it together with another. Three pictures of the last six have to agree on that, since one
 * can be of a moment before. From then on it stays so: two stars side by side remain two.
 */
export function noteLook(star: string, looks: number | null, two: boolean) {
  const before = star === pictures.star ? pictures.two : [];
  pictures = { star, two: [...before.slice(-5), two] };
  setNight({ looks, two: pictures.two.filter(Boolean).length > 2 ? star : night.two });
}

/** One more rough picture, with the width of the ring in it: null for none, undefined where nothing can be read. */
export function noteRing(since: number, frame: number, width: number | null | undefined) {
  if (since === ringsOf.since && frame <= ringsOf.frame) return;
  const before = since === ringsOf.since ? night.rings : [];
  ringsOf = { since, frame };
  setNight({
    rings: width == null ? before : [...before.slice(-59), width],
    search: looked(night.search ?? UNSEARCHED, since, frame, width),
  });
}

/** How long a run may take to come back that was let go of for a moment only. */
const BACK_MS = 10_000;
const lately = (then: number | null) => then != null && Date.now() - then < BACK_MS;
/** When it was first seen to have ended, although this page did not end it: another one may be finding the exposure. */
let gone: number | null = null;
/** When this page let go of it for good. */
let over: number | null = null;
/** This page finding the exposure. */
let again: Promise<unknown> = Promise.resolve();
/** Whether another page may have let go of it for a moment. It does that for a reason that this one sees too. */
const elsewhere = () => gone != null || night.finderTurned.glare > 0 || night.finderTurned.blind > 0;

/** What the console says of the finder's focuser, and the widths that are new in it. */
function finderSays(finder: FinderFocus | null): Partial<Night> {
  const { relit, finderTurned } = night;
  if (finder?.state === "running") {
    // It was stopped here just when another page had let go of it for a moment, and that one has begun it again.
    if (lately(over)) {
      end(over).catch(() => {});
      return {};
    }
    const goesOn = relit != null || lately(gone);
    gone = null;
    return { finder, finderTurned: byConsole(finderTurned, finder, goesOn) };
  }
  // Let go for a moment only: that it has ended is no news then.
  if (relit != null) return {};
  // Nor where another page has done that.
  if (finderAid(night) && finder?.ended === "stopped" && elsewhere()) {
    gone ??= Date.now();
    if (lately(gone)) return {};
  }
  gone = null;
  return { finder };
}

const already = (error: unknown) => error instanceof ApiError && /already running/.test(error.message);

/** Begin, or join in where it was begun on another device. */
export async function beginFinder() {
  over = null;
  await change(postFinderFocus, ({ focus }) => finderSays(focus)).catch((error) => {
    if (!already(error)) throw error;
  });
}

/** Whoever is done with it is done, also while the exposure is being found. */
export async function endFinder() {
  // Another page may be about to begin it again by itself. Where none is, whoever begins it after this is a person.
  const unsure = night.relit != null || elsewhere();
  // What is on its way would get there last, and begin it again.
  setNight({ relit: null });
  await Promise.race([again, nap(2000)]);
  await end(unsure ? Date.now() : null);
}
const end = (at: number | null) =>
  change(deleteFinderFocus, ({ focus }) => {
    [gone, over] = [null, at];
    return { finder: focus };
  });

/** One more of the finder's pictures has been read, with the width of its stars and how bright they are. */
export function notePicture(picture: number, width: number | null, light?: number) {
  const { finder, live, finderTurned, relit } = night;
  // In a moment the console says how wide they are, and it measures them better than a picture. If it finds too few for
  // that, the next picture counts.
  if (finder != null && settling(night, finder)) return;
  const measures = finder != null && measured(finder) != null;
  // Stars that it can match are nearly sharp. What is so wide then is glare.
  const glare = matches(night, finder) && (width ?? 0) > 25;
  const [found, stars] = [glare ? null : width, live?.stars ?? 0];
  setNight({ finderTurned: byPicture(finderTurned, picture, found, stars, measures, light, relit != null) });
  expose();
}

/** The console holds the finder's exposure while its focuser is turned, and it may not suit the stars any more. */
function expose() {
  const relit = unfit(night.finderTurned);
  if (!open || relit == null || night.relit != null || gone != null || !finderAid(night)) return;
  setNight({ relit });
  again = afresh(relit === "longer").finally(() => setNight({ relit: null }));
}

/** Let go for a few seconds the camera finds a better exposure by itself. Then it goes on from where it was. */
async function afresh(longer: boolean) {
  // A phone that fell asleep over it does not begin anything when it wakes, and nor does a page that was closed.
  const until = Date.now() + 60_000;
  const wanted = () => open && night.relit != null && Date.now() < until;
  const wait = async (least: number, most: number, enough: () => boolean) => {
    for (let i = 0; i < most && wanted() && (i < least || !enough()); i += 1) await nap(500);
  };
  // Where only the answer is lost it has ended all the same, so it goes on either way.
  await change(deleteFinderFocus).catch(() => {});
  await wait(5, 12, () => (longer ? night.finderTurned.blind === 0 : (night.live?.stars ?? 0) < 46));
  while (wanted())
    try {
      await change(postFinderFocus, ({ focus }) => finderSays(focus));
      break;
    } catch (error) {
      // Another page was quicker, or it was never let go of. Either way it goes on.
      if (already(error)) {
        gone = Date.now();
        break;
      }
      await nap(1000);
    }
  if (!longer) await wait(0, 6, () => night.finder != null && measured(night.finder) != null);
}
const nap = (ms: number) => new Promise((then) => setTimeout(then, ms));

/** Ask everything now: after a change, and when the page comes back to the front. */
export function refresh() {
  for (const q of QUESTIONS) if (q.every(night) != null) void ask(q);
}

/** Make a change and show its answer at once, before any question asked earlier can undo it. */
export async function change<T>(make: () => Promise<T>, take?: (answer: T) => Partial<Night>): Promise<T> {
  try {
    const answer = await make();
    if (take) setNight(take(answer));
    return answer;
  } finally {
    changedAt = performance.now();
    refresh();
  }
}

/** Ask all evening, until the page is closed. */
export function start(): () => void {
  open = true;
  heardAt = performance.now();
  for (const q of QUESTIONS) void ask(q);
  const quiet = () => {
    for (const timer of timers.values()) clearTimeout(timer);
  };
  const turned = () => {
    // A phone in a pocket asks nothing and is sent nothing, but for whoever goes by its sound.
    if (document.hidden) {
      quiet();
      return hearers > 0 ? undefined : shutLive();
    }
    heardAt = performance.now();
    refresh();
    if (lookers > 0) openLive();
  };
  document.addEventListener("visibilitychange", turned);
  return () => {
    open = false;
    quiet();
    document.removeEventListener("visibilitychange", turned);
  };
}

// ---------------------------------------------------------------- the finder camera's view

let lookers = 0;
/** Somebody has their eyes elsewhere and goes by the sound, with the screen dark by and by. */
let hearers = 0;
export function hearLive(): () => void {
  hearers += 1;
  return () => void (hearers -= 1);
}
let feed: EventSource | null = null;
let retry = 0;

/** Pictures come less often than reports, so the newest stars are not quite the ones on show. */
export function take(live: LiveReport) {
  const frame = live.preview_seq;
  const theirs = live.frame_id === frame;
  const late = frame != null && frame !== night.stars?.frame;
  const fresh = frame != null && (theirs || late);
  const known = live.report.status === "match_found";
  const up = upright(night.up, live.up_deg, night.session?.pointing?.alt_deg);
  if (up.deg !== night.up.deg) remember("finder.up", up.deg!);
  setNight({
    live,
    up,
    ...(fresh && { stars: { frame, at: live.report.detected } }),
    ...(fresh && known && { shown: live }),
    ...(known && { matched: live.time }),
  });
}

function shutLive() {
  clearTimeout(retry);
  feed?.close();
  feed = null;
}

function openLive() {
  if ((document.hidden && hearers === 0) || (feed != null && feed.readyState !== EventSource.CLOSED)) return;
  feed = new EventSource("/api/live");
  feed.addEventListener("live", (event) => take(JSON.parse((event as MessageEvent<string>).data) as LiveReport));
  feed.addEventListener("error", () => {
    if (feed?.readyState !== EventSource.CLOSED) return;
    clearTimeout(retry);
    retry = window.setTimeout(() => lookers > 0 && openLive(), 2000);
  });
}

/** Keep the finder camera's view coming while a screen shows it. Each open view costs the Pi a connection. */
export function watchLive(): () => void {
  lookers += 1;
  openLive();
  return () => {
    lookers -= 1;
    // The next screen often wants it too, so it is closed a moment later.
    setTimeout(() => {
      if (lookers > 0) return;
      shutLive();
      // Whoever looks next wants the view of that moment, not this one's.
      setNight({ live: null, stars: null });
    }, 3000);
  };
}
