// The camera has one owner on this page. It takes one photo at a time, and until that is in it turns down every other
// order: a list of targets that is begun in such a moment ends at once, and the telescope goes to rest. So whoever needs
// the camera waits here until it is free. The viewfinder's own photos are taken here as well: one for each tap that asks
// for one, its match, and where the telescope was sent from here, bringing the target into the middle. Nothing here ever
// breaks off a photo. One that is ended halfway can hang the camera for good.
import {
  ApiError,
  postImagingFrame,
  postImagingSolve,
  postTrack,
  putImagingSettings,
  type ImagingView,
  type ObservingSession,
} from "./api";
import { asSet, change, getNight, setNight, type Night } from "./console";
import { exactly } from "./framing";
import { unheard } from "./gear";
import { broken, held, moving } from "./guide";
import {
  ARRIVES_S,
  beside,
  dueAt,
  givenUpAt,
  inFlight,
  LATE_S,
  matching,
  occupied,
  taken,
  type Aiming,
} from "./viewfinder";
import { span } from "./words";

/** Gives the mount its orders one after another, and none once Stop has been pressed. */
type Order = <T>(give: () => Promise<T>, take?: (answer: T) => Partial<Night>) => Promise<T>;

const nap = (ms: number) => new Promise((then) => setTimeout(then, ms));
const imaging = (view: ImagingView) => ({ imaging: asSet(view) });
const session = (s: ObservingSession) => ({ session: s, now: s.time ?? getNight().now });

/** Wait until the console says so. False when it never does, or nobody wants to know any more. */
export async function until(test: (n: Night) => boolean, over: () => boolean, seconds: number): Promise<boolean> {
  const end = Date.now() + seconds * 1000;
  while (!over()) {
    if (test(getNight())) return true;
    if (Date.now() > end) return false;
    await nap(100);
  }
  return false;
}
const never = () => false;

// ---------------------------------------------------------------- free the camera, then

/** How many looks this page has begun. Only the last one goes on. */
let looks = 0;
/** This page's own look is over: what was asked for now counts more. A photo it has begun still has to come in. */
export function drop() {
  looks += 1;
  if (getNight().aiming != null) setNight({ aiming: null });
}

/** The telescope has let go for a moment to be told where the camera looks. Nothing else begins until it follows again. */
let between: Promise<unknown> = Promise.resolve();
export const settled = () => between.catch(() => {});

/** How long the console may take to answer, how soon it is worth a word that something is waited for, and for how long a match is. */
const [PATIENCE_MS, SOON_MS, MATCH_MS] = [5000, 1500, 60_000];

/** A phone that has not looked for so long was asleep. What was wanted before may be another thing by the time it wakes. */
const ASLEEP_MS = 10_000;

/**
 * Wait until the camera has no photo on its way and none to match. False when nobody wants it any more by then. One that
 * should have been here long ago is not waited for: the camera has gone silent.
 */
export async function free(wanted: () => boolean, tell: (note: string) => void): Promise<boolean> {
  await settled();
  drop();
  const began = Date.now();
  let looked = began;
  const awake = () => Date.now() - looked < ASLEEP_MS;
  while (wanted() && awake()) {
    looked = Date.now();
    // What this page knows of the camera can be some seconds old.
    const answer = await fetch("/api/imaging", { signal: AbortSignal.timeout(PATIENCE_MS) });
    const view = (await answer.json()) as ImagingView;
    setNight(imaging(view));
    const [frame, waited, { now }] = [inFlight(view), Date.now() - began, getNight()];
    if (frame == null && (!matching(view) || waited > MATCH_MS)) return wanted() && awake();
    if (frame != null && now > dueAt(frame) + LATE_S) {
      // With all of the telescope silent it isn't the camera's cables.
      const all = unheard(getNight());
      if (all != null) throw new ApiError(all);
      const left = givenUpAt(frame) - now;
      const when = left > 0 ? `, then try again in ${span(left)}` : "";
      throw new ApiError(`The camera is silent. Check its cables${when}`);
    }
    if (waited > SOON_MS) tell("Waiting for the last photo.");
    await nap(300);
  }
  return false;
}

// ---------------------------------------------------------------- one look through the camera

/** What a move from here has gone to, for as long as no photo has shown it in the middle. */
let unsure: string | null = null;
/** The telescope is sent there from here. Null: it was stopped, or is on its way to something else. */
export const bound = (name: string | null) => void (unsure = name);

/** A move can take minutes. One that takes longer than that has nobody waiting for it. */
const MOVE_S = 300;
/**
 * The first photos after a move bring the target into the middle. A long photograph would do that itself, and a few
 * minutes from where the telescope stands wouldn't: they wait for it here.
 */
export async function centred(wanted: () => boolean, tell: (note: string) => void) {
  const wait = async (words: string, still: (n: Night) => boolean) => {
    if (!still(getNight())) return;
    tell(words);
    await until(
      (n) => !still(n),
      () => !wanted(),
      MOVE_S,
    );
  };
  await wait("It begins as soon as that is in the middle.", (n) => unsure != null && n.aiming != null && !pushed(n));
  await wait("It begins where you let go.", (n) => n.session?.track?.push?.state === "moving");
}
/** So long the telescope has to stand still before a photo tells the console where the camera looks, or one photo's length. */
const CALM_S = 10;
/** So many more photos may try to tell it. */
const TRIES = 3;
/**
 * It takes hold of a place with a little swing. That comes a second after it has got there and is over after some more,
 * and a photo that is begun before then has lines in it for stars.
 */
const SWING_S = 4;
/** Its aim can stay off for much longer than that. After so long the photo is taken all the same. */
const STEADY_S = 45;
/** So near, in arcseconds, it holds still enough for a photo. */
const STILL_ARCSEC = 10;

/** The telescope has come to rest on what was chosen, and follows it. */
export const there = (n: Night) => {
  const { track, target } = n.session ?? {};
  return track?.state === "tracking" && track.target?.id === target?.id && !moving(n);
};
/** A hand has pushed it elsewhere since. It stays where that has left it, and nothing here brings it back. */
const pushed = (n: Night) => n.session?.track?.push != null;
/** It never will. */
const fell = (n: Night) => broken(n) || (!moving(n) && n.session?.track?.wanted !== true);
/** Wait for the end of a move that was ordered here. False when it doesn't get there. */
export const lands = async (over: () => boolean = never) =>
  (await until((n) => there(n) || fell(n), over, MOVE_S)) && there(getNight());

interface Look {
  orders: () => Order;
  /** A move was just ordered here, and it waits for the end of that. */
  moved?: boolean;
  /** Or it waits for so many seconds. */
  wait?: number;
}

/**
 * Take a photo and have it matched. After a move that was ordered here, and for as long as none has shown the target in
 * the middle, the photo brings it there. What this gives back is done once the photo has begun, or fails with what the
 * console says to that.
 */
export function look(what: Look): Promise<void> {
  const mine = (looks += 1);
  // Somebody elsewhere may begin a photograph meanwhile. To let go of the target would end that.
  const over = () => mine !== looks || occupied(getNight());
  const { exposure_ms = 0 } = getNight().imaging?.settings ?? {};
  const due = what.wait != null ? getNight().now + what.wait + exposure_ms / 1000 + ARRIVES_S : null;
  setNight({ aiming: { step: "stand", bring: false, due, first: null, far: null } });
  return new Promise((begun, refused) => {
    void go(what, over, begun)
      .catch(refused)
      .finally(() => {
        begun();
        if (mine === looks) setNight({ aiming: null });
      });
  });
}

/** The viewfinder is on the screen. */
let up = false;
export const onShow = (is: boolean) => void (up = is);
/** So long after the last change to how the camera is set nobody is about to change it again. */
const DECIDED_S = 2;
/** The camera was set another way. Whoever is at the viewfinder sees what comes of it. */
export function resettled(orders: () => Order) {
  const n = getNight();
  if (up && !moving(n) && !taken(n)) look({ orders, wait: DECIDED_S }).catch(() => {});
}

async function go({ orders, moved = false, wait = 0 }: Look, over: () => boolean, begun: () => void) {
  const say = (part: Partial<Aiming>) => {
    const { aiming } = getNight();
    if (!over() && aiming != null) setNight({ aiming: { ...aiming, ...part } });
  };
  const swing = async () => {
    const { now, imaging: v } = getNight();
    const photo_s = (v?.settings?.exposure_ms ?? 0) / 1000 + ARRIVES_S;
    say({ step: "stand", due: now + SWING_S + photo_s });
    // Without a number for the aim there is nothing to wait for but the swing.
    const still = (n: Night) => !((n.session?.track?.readout?.distance_arcsec ?? 0) >= STILL_ARCSEC);
    await until((n) => n.now >= now + STEADY_S || (n.now >= now + SWING_S && still(n)), over, 2 * STEADY_S);
    say({ due: getNight().now + photo_s });
  };
  if (wait > 0) await nap(wait * 1000);
  if (moved) {
    if (!(await lands(over))) return;
    await swing();
  }
  if (pushed(getNight())) bound(null);
  // Moved by somebody else since, or not following at all, it is brought nowhere.
  const at = held(getNight());
  const bring = unsure != null && at != null && exactly(at) === unsure && there(getNight());
  say({ bring });
  for (let [tries, spoilt, told] = [0, false, false]; ;) {
    const id = await take(over, say, begun);
    if (id == null || over()) return;
    say({ step: "match", first: getNight().aiming?.first ?? id });
    if (!(await match(id, over))) {
      // Somebody else's photo has come between, and the console matches only the last one.
      if (spoilt) return;
      spoilt = true;
      continue;
    }
    const n = getNight();
    const { on } = n.photos;
    if (!bring || over() || on?.id !== id || on.match == null || typeof on.match !== "object") return;
    const far = beside(n, on);
    // Once it was told where the camera looks it comes no nearer than this.
    if (far == null || told || pushed(n)) return bound(null);
    say({ far });
    const { last } = n.imaging?.relation ?? {};
    if (last?.frame_id === id && (last.outcome === "measured" || last.outcome === "replaced")) {
      say({ step: "centre" });
      if (!(await again(orders, over))) return bound(null);
      await swing();
      told = true;
      continue;
    }
    if (tries === TRIES) return bound(null);
    tries += 1;
    // It takes the word only of a photo before which the telescope has stood still for a while.
    const calm = Math.max(CALM_S, on.exposure);
    say({ step: "stand", due: Math.max(n.now, n.photos.stirred + calm) + on.exposure + ARRIVES_S });
    if (!(await until((m) => m.now >= m.photos.stirred + calm, over, 2 * calm))) return;
  }
}

/** What the console says to any order for the camera while there is a photo on its way, also one this page had not heard of. */
export const SHOT = /an exposure is (already )?in progress/i;

/** Before the first photo since the console was switched on: how the photos of the last photograph were taken. */
export async function sendAhead() {
  const ahead = getNight().imaging?.ahead;
  if (ahead != null) await change(() => putImagingSettings(ahead), imaging);
}

/** One photo. One that somebody else has just begun will do as well. Null when it came to nothing. */
async function take(over: () => boolean, say: (part: Partial<Aiming>) => void, begun: () => void) {
  let id: number | null = null;
  for (let tries = 0; id == null; tries += 1) {
    if (over()) return null;
    const n = getNight();
    const on = inFlight(n.imaging);
    const late = on != null && n.now > dueAt(on) + LATE_S;
    if (on != null && !late) {
      if (on.purpose === "frame" && (on.requested_at ?? 0) >= n.photos.stirred) id = on.id;
      else if (!(await until((m) => inFlight(m.imaging)?.id !== on.id, over, on.exposure_ms / 1000 + LATE_S)))
        return null;
      continue;
    }
    try {
      await sendAhead();
      const { frame } = await change(postImagingFrame, imaging);
      if (frame == null) return null;
      id = frame.id;
    } catch (error) {
      if (late || tries === TRIES || !(error instanceof ApiError) || !SHOT.test(error.message)) throw error;
      await nap(400);
    }
  }
  begun();
  say({ step: "photo", due: null });
  // One that never comes is given up by the console itself.
  await until(({ imaging: v }) => v?.frame?.id !== id || inFlight(v) == null, over, Infinity);
  const { frame } = getNight().imaging ?? {};
  return frame?.id === id && frame.state === "saved" ? id : null;
}

/** What the console says to a match while it is at another one, or has not got all of the photo yet. */
const NOT_YET = /already running|still arriving/;

/** Have a photo matched. False when nothing can come of that: it is no longer the newest. */
export async function match(id: number, over: () => boolean = never): Promise<boolean> {
  const done = ({ imaging: v }: Night) => v?.solve?.frame_id === id && !matching(v);
  for (let tries = 0; tries < 10; tries += 1) {
    if (matching(getNight().imaging)) await until(({ imaging: v }) => !matching(v), over, MATCH_MS / 1000);
    if (over() || done(getNight())) break;
    try {
      await change(postImagingSolve, imaging);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (NOT_YET.test(error.message)) await nap(300);
      else if (/no imaging solver/.test(error.message)) return untold(id);
      else break;
    }
  }
  return done(getNight());
}

/** Nothing here can match photos. So this one tells nothing, whatever is in it. */
function untold(id: number): boolean {
  const { photos } = getNight();
  if (photos.on?.id === id) setNight({ photos: { ...photos, on: { ...photos.on, match: "untold" } } });
  return true;
}

/** The telescope's computer was out of reach. What was asked of it may have been done or not. */
const unanswered = (error: unknown) => error instanceof TypeError;
/** So long it is worth trying again. After that it has drifted out of the picture, and the page says so. */
const REACH_MS = 60_000;

/** Told to take hold, and told again until it hears, or somebody wants something else. */
export async function holdOn(order: Order) {
  for (const end = Date.now() + REACH_MS; ; await nap(1000))
    try {
      return await order(() => postTrack(true), session);
    } catch (error) {
      if (!unanswered(error) || Date.now() > end) throw error;
    }
}

/**
 * Let go for a moment, and take hold again. While it follows, the console keeps to itself what a photo has told it of
 * where the camera looks. The first time that it knows where it points without following, it makes use of that, and goes
 * to the target by it. Without waiting for that the move ends with a mount that seems to have slipped.
 */
async function again(orders: () => Order, over: () => boolean): Promise<boolean> {
  for (let tries = 0; tries < 2 && !over(); tries += 1) {
    between = (async () => {
      const order = orders();
      try {
        const seq = (await order(() => postTrack(false), session)).pointing?.seq;
        await until((n) => n.session?.pointing?.seq !== seq && n.session?.axis_move?.state !== "moving", never, CALM_S);
      } catch (error) {
        // It may have let go all the same.
        if (!unanswered(error)) throw error;
      }
      await holdOn(order);
    })();
    await between;
    if (await lands(over)) return true;
  }
  return false;
}
