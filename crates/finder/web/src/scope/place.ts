// Where on the page someone is. Mostly nowhere in particular: the page follows the night.
// A tap on a step or a target pins it there, and the phone's back button undoes the tap.
import { useSyncExternalStore } from "react";
import type { Stage } from "./guide";

export interface Place {
  /** A stage someone chose to look at, or null to follow the night. */
  stage: Stage | null;
  /** A target opened from the list. */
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
  "shoot",
  "darks",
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
  return { stage: known, target: ((known === "choose" || known === "mosaic") && target) || null };
}

const write = (p: Place) =>
  p.stage == null ? "" : `#${p.stage}${p.target != null ? `/${encodeURIComponent(p.target)}` : ""}`;

let place = read(location.hash);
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

/** Put a place in the address, as a new step for the back button or in place of the last one. */
function note(to: Place, step: boolean) {
  const url = write(to) || location.pathname + location.search;
  try {
    if (step && stacked() === 0) history.pushState(to, "", url);
    else history.replaceState(to, "", url);
  } catch {
    // A file opened from disk may refuse; the page still moves.
  }
}

/** How far in a place is: following the night, one of its steps, or something opened from there, and from that. */
const depth = ({ stage, target }: Place) =>
  stage == null ? 0 : stage === "mosaic" ? 3 : target != null || ["add", "night", "darks"].includes(stage) ? 2 : 1;

/** Go somewhere. Going further in adds a step for the back button; anything else replaces the last one. */
export function visit(stage: Stage | null, target: string | null = null) {
  const to = { stage, target };
  const step = depth(to) > depth(place);
  if (leaving) next = () => note(to, step);
  else note(to, step);
  show(to);
}

/**
 * What lies over the page, or was opened on it, is a step of its own, so that the phone's back button takes it away
 * and nothing more. The last one is on top.
 */
const lids: (() => void)[] = [];
/** How many lie there at the step the browser is at. */
const stacked = () => (history.state as { lid?: number } | null)?.lid ?? 0;
/** The browser is on its way back from a step that has gone, and what to note down once it is there. */
let leaving = false;
let next: (() => void) | null = null;

/** Something now lies over the page; `off` takes it away. Call what this gives back once it is gone. */
export function lay(off: () => void): () => void {
  const own = lids.length + 1;
  try {
    history.pushState({ lid: own }, "", location.href);
  } catch {
    return () => {};
  }
  lids.push(off);
  return () => {
    lids.splice(lids.indexOf(off), 1);
    // Unless the page has gone on from there, the step that was for this goes with it.
    if (stacked() !== own) return;
    leaving = true;
    history.back();
  };
}

window.addEventListener("popstate", () => {
  if (leaving) {
    leaving = false;
    next?.();
    next = null;
  } else if (lids.length > 0) lids.at(-1)!();
  else show(read(location.hash));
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

const BEGUN = "finder.begun";
let begunAt = remembered(BEGUN);

/** A night opens on its first screen once, then the page goes wherever the night has got to. */
export const hasBegun = (now: number) => Math.abs(now - begunAt) < 12 * 3600;

export function begin(now: number) {
  begunAt = now;
  remember(BEGUN, now);
  show({ ...place });
}
