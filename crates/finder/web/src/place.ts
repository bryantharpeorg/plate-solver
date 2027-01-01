// Where on the page someone is. Mostly nowhere in particular: the page follows the night.
// A tap on a step or a target pins it there, and the phone's back button undoes the tap.
import { useSyncExternalStore } from "react";
import type { Stage } from "./guide";

export interface Place {
  /** A stage someone chose to look at, or null to follow the night. */
  stage: Stage | null;
  /** A target opened from the list, or the one that another is to be added to. */
  target: string | null;
}

const STAGES: Stage[] = [
  "start",
  "focus",
  "align",
  "choose",
  "mosaic",
  "add",
  "night",
  "move",
  "look",
  "aim",
  "shoot",
  "darks",
  "collimate",
];

/** An address someone cut short, or a chat app mangled, still opens the page. */
const plain = (part: string) => {
  try {
    return decodeURIComponent(part);
  } catch {
    return "";
  }
};

export function read(hash: string): Place {
  const [stage, target] = hash.replace(/^#/, "").split("/").map(plain);
  const known = STAGES.find((s) => s === stage) ?? null;
  return { stage: known, target: (["choose", "mosaic", "add"].includes(known ?? "") && target) || null };
}

const write = (p: Place) =>
  p.stage == null ? "" : `#${p.stage}${p.target != null ? `/${encodeURIComponent(p.target)}` : ""}`;

let place = read(location.hash);
/** The place as the address has it. While something lies over the page, that can be the one before. */
let noted = place;
const watchers = new Set<() => void>();
const show = (p: Place) => {
  place = p;
  for (const watcher of watchers) watcher();
};

export const usePlace = () =>
  useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    () => place,
  );
export const getPlace = () => place;

/** How far in a place is: following the night, one of its steps, or something opened from there, and from that. */
const depth = ({ stage, target }: Place) => {
  if (stage == null) return 0;
  const further = stage === "mosaic" || (stage === "add" && target != null);
  return further ? 3 : target != null || ["add", "night", "darks", "collimate"].includes(stage) ? 2 : 1;
};

/** Go somewhere. Going further in adds a step for the back button; anything else replaces the last one. */
export function visit(stage: Stage | null, target: string | null = null) {
  place = { stage, target };
  even();
  show(place);
}

/**
 * What lies over the page, or was opened on it, is a step of its own, so that the phone's back button takes it away
 * and nothing more. The last one is on top.
 */
const lids: (() => void)[] = [];

/** Something now lies over the page; `off` takes it away. Call what this gives back once it is gone. */
export function lay(off: () => void): () => void {
  lids.push(off);
  soon();
  return () => {
    lids.splice(lids.indexOf(off), 1);
    soon();
  };
}

/** For how many of them the browser has a step, at the one it is at. */
const stacked = () => (history.state as { lid?: number } | null)?.lid ?? 0;
/** The browser is on its way back over steps that are no longer needed. */
let leaving = false;

/** Make the browser's steps what they should be: the place, and one more for each thing that lies over it. */
function even() {
  // This is called again once the browser is there.
  if (leaving) return;
  const spare = stacked() - lids.length;
  if (spare > 0) {
    leaving = true;
    return history.go(-spare);
  }
  try {
    if (stacked() === 0 && place !== noted) {
      const url = write(place) || location.pathname + location.search;
      if (depth(place) > depth(noted)) history.pushState(place, "", url);
      else history.replaceState(place, "", url);
      noted = place;
    }
    for (let lid = stacked() + 1; lid <= lids.length; lid += 1) history.pushState({ lid }, "", location.href);
  } catch {
    // A file opened from disk may refuse; the page still moves.
  }
}

/** The same once everything that comes and goes at one press has done so: one thing may take the place of another. */
let asked = false;
function soon() {
  if (asked) return;
  asked = true;
  queueMicrotask(() => {
    asked = false;
    even();
  });
}

window.addEventListener("popstate", () => {
  if (leaving) {
    leaving = false;
    even();
  } else if (lids.length > stacked()) for (const off of lids.slice(stacked()).reverse()) off();
  else show((noted = read(location.hash)));
});

// ---------------------------------------------------------------- tonight has begun

/** A moment this phone remembers, by the console's clock. In a browser that keeps nothing it holds for the visit. */
export function remembered(key: string): number {
  try {
    return Number(localStorage.getItem(key) ?? 0);
  } catch {
    return 0;
  }
}
export function remember(key: string, now: number) {
  try {
    localStorage.setItem(key, String(now));
  } catch {
    // Said above.
  }
}

/** The same for more than a moment in time. */
export function stored<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}
export function store(key: string, what: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(what));
  } catch {
    // Said above.
  }
}

const BEGUN = "finder.begun";
let begunAt = remembered(BEGUN);

/** A night opens on its first screen once, then the page goes wherever the night has got to. */
export const hasBegun = (now: number) => Math.abs(now - begunAt) < 12 * 3600;

export function begin(now: number) {
  begunAt = now;
  remember(BEGUN, now);
  show({ ...place });
}
