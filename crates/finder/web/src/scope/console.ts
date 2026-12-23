// The page's one copy of the night. It asks the console the same few questions in turn,
// faster while something is happening, and stops while nobody is looking. The Raspberry Pi
// has a telescope to run: no question goes out before the last one was answered.
import { useSyncExternalStore } from "react";
import type { FinderFocus, ImagingView, LiveReport, ObservingSession, PlanView, SetupView, StatusView } from "../api";
import { camera, focusing, gearUp, moving, planning, running, type Facts } from "./guide";
import { getPlace, remember, remembered } from "./place";
import { photoByPhoto, UNSEEN } from "./width";

export interface Night extends Facts {
  finder: FinderFocus | null;
  live: LiveReport | null;
  /** The stars in the finder picture on show, and its frame: what a tap on that picture is about. */
  stars: { frame: number; at: [number, number][] } | null;
  /** False when the console wants this device paired again. */
  paired: boolean;
  /** Widths of the far-out star this phone has measured in the current focusing, sensor pixels. */
  rings: number[];
  /** How wide the star in the close-up on show looks, in sensor pixels. */
  looks: number | null;
  /** When the pause that was last carried on from would have ended: the next one is another. */
  answered: number;
}

let night: Night = {
  online: true,
  now: Date.now() / 1000,
  setup: null,
  status: null,
  session: null,
  imaging: null,
  plan: null,
  finder: null,
  live: null,
  stars: null,
  paired: true,
  rings: [],
  looks: null,
  answered: 0,
  asItWas: remembered("finder.focus"),
};

const watchers = new Set<() => void>();
const subscribe = (watcher: () => void) => {
  watchers.add(watcher);
  return () => watchers.delete(watcher);
};

export const getNight = () => night;
export const useNight = () => useSyncExternalStore(subscribe, getNight);

export function setNight(change: Partial<Night>) {
  night = { ...night, ...change };
  for (const watcher of watchers) watcher();
}

/** An earlier night's focus will do tonight. The console has no word for it: it counts that one as done anyway. */
export function keepFocus() {
  setNight({ asItWas: night.now });
  remember("finder.focus", night.now);
}

/** What the console says of its night plan. None is an answer too. */
export const planOf = (body: unknown): PlanView | null =>
  Array.isArray((body as PlanView | null)?.items) ? (body as PlanView) : null;

/** The finder camera's own focuser is being turned. */
export const finderAid = (n: Night) => n.finder?.state === "running";

interface Question {
  path: string | (() => string);
  /** Milliseconds until it is asked again, or null while it need not be asked. */
  every: (n: Night) => number | null;
  take: (body: unknown) => Partial<Night>;
}

const active = (n: Night) => {
  const aid = n.imaging?.focus?.aid;
  return running(n) != null || (aid != null && aid.state !== "ended") || n.imaging?.stack?.state === "stacking";
};
const waking = (n: Night) => n.setup == null || !gearUp(n) || Object.keys(n.missed ?? {}).length > 0;

/** Someone has tonight's list in front of them, and it may be changed in the chat meanwhile. */
const reading = () => ["add", "night"].includes(getPlace().stage ?? "");

const SETUP: Question = {
  path: "/api/setup",
  every: (n) => (waking(n) ? 1500 : 4000),
  take: (body) => ({ setup: (body as { setup: SetupView | null }).setup }),
};

const QUESTIONS: Question[] = [
  {
    path: "/api/session",
    every: (n) => (moving(n) ? 500 : 1000),
    take: (body) => {
      const session = body as ObservingSession;
      const now = session.time ?? Date.now() / 1000;
      // Until the first answer this phone's clock stands in for the console's, which may be a good way off.
      const first = night.session == null && night.missed != null;
      return {
        session,
        now,
        ...(first && { missed: Object.fromEntries(Object.keys(night.missed!).map((key) => [key, now])) }),
      };
    },
  },
  {
    path: "/api/imaging",
    // A star being focused is worth every frame; an eyepiece night only needs to know the camera is off.
    every: (n) => (focusing(n, false) ? 350 : active(n) ? 1000 : camera(n) ? 3000 : 8000),
    take: (body) => {
      const imaging = body as ImagingView;
      const { state, pause_ends_at: pause } = imaging.run ?? {};
      const same = state === "focus_pause" && (pause == null || pause === night.answered);
      star = photoByPhoto(star, imaging.focus?.aid);
      return { imaging, carriedOn: night.carriedOn === true && same, widths: star.widths };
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
      const down = status.groups.flatMap((g) => g.rows).filter((r) => r.state === "down");
      return { status, missed: Object.fromEntries(down.map((r) => [r.key, night.missed?.[r.key] ?? night.now])) };
    },
  },
  {
    path: "/api/imaging/plan",
    every: (n) =>
      !camera(n) ? null : planning(n) != null || running(n)?.by === "plan" ? 2500 : reading() ? 3000 : 15_000,
    take: (body) => ({ plan: planOf(body) }),
  },
  {
    path: "/api/finder-camera/focus",
    every: (n) => (finderAid(n) ? 700 : null),
    take: (body) => ({ finder: (body as { focus: FinderFocus | null }).focus }),
  },
];

const PATIENCE_MS = 5000;
/** This long without a word is a telescope out of reach. Less is Wi-Fi being Wi-Fi. */
const SILENCE_MS = 4000;
const timers = new Map<Question, number>();
const asking = new Set<Question>();
/** A page that has been closed asks nothing more. */
let open = false;
/** When the last change this page made was answered: an older answer would undo it on screen. */
let changedAt = 0;
export const lastChange = () => changedAt;
/** When the console was last heard from. */
let heardAt = performance.now();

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
    if (response.status === 401 || response.status === 403) setNight({ paired: false });
    else if (response.ok) {
      const body: unknown = await response.json();
      const before = focusing(night, false);
      if (began >= changedAt) setNight({ ...q.take(body), online: true });
      // The focuser has just been let go: what that came to stands in the list of steps.
      if (before != null && focusing(night, false) == null) void ask(SETUP);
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

/** One more width read from a rough picture. A new focusing starts a new list. */
export function noteRing(since: number, frame: number, width: number | null) {
  if (since === ringsOf.since && frame <= ringsOf.frame) return;
  const before = since === ringsOf.since ? night.rings : [];
  ringsOf = { since, frame };
  setNight({ rings: width == null ? before : [...before.slice(-59), width] });
}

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
    // A phone in a pocket asks nothing and is sent nothing.
    if (document.hidden) {
      quiet();
      return shutLive();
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
let feed: EventSource | null = null;
let retry = 0;

/** Pictures come less often than reports, so the newest stars are not quite the ones on show. */
export function take(live: LiveReport) {
  const frame = live.preview_seq;
  const theirs = live.frame_id === frame;
  const late = frame != null && frame !== night.stars?.frame;
  setNight({ live, ...(frame != null && (theirs || late) && { stars: { frame, at: live.report.detected } }) });
}

function shutLive() {
  clearTimeout(retry);
  feed?.close();
  feed = null;
}

function openLive() {
  if (document.hidden || (feed != null && feed.readyState !== EventSource.CLOSED)) return;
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
