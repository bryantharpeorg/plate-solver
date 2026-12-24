// How somebody wants to see each target's photographs. That is kept on this phone only: nothing here changes what lies
// on the telescope's computer, or what it is doing.
import { useEffect, useSyncExternalStore } from "react";
import { itself } from "../framing";
import { BRIGHT, type Look } from "../look/clean";
import { store, stored } from "../place";

const KEY = "finder.looks";

interface Chosen extends Partial<Look> {
  on: boolean;
}
interface Looks {
  /** Whether the last one was to be cleaned up. */
  on: boolean;
  of: Record<string, Chosen>;
}

let looks: Looks | null = null;
const all = () => (looks ??= stored<Looks>(KEY) ?? { on: false, of: {} });
const watchers = new Set<() => void>();

function choose(target: string, chosen: Chosen) {
  // The same page in another tab may have noted some down since.
  const { of } = stored<Looks>(KEY) ?? all();
  looks = { on: chosen.on, of: { ...of, [itself(target)]: chosen } };
  store(KEY, looks);
  for (const watcher of watchers) watcher();
}

/** Its photographs as they come, or how else. */
export function lookOf(target: string): Look | null {
  const { on, of } = all();
  const { bright = BRIGHT, dark, ...own } = of[itself(target)] ?? { on };
  return own.on ? { bright, dark } : null;
}

/** On or off. What was set for it by hand is there again the next time. */
export const turn = (target: string, on: boolean) => choose(target, { ...all().of[itself(target)], on });
export const set = (target: string, look: Look) => choose(target, { ...look, on: true });

/** A new target begins as the last one was left, and stays so, whatever is pressed for another one after that. */
export function begin(target: string) {
  const { on, of } = all();
  if (of[itself(target)] == null) choose(target, { on });
}
/** All that have begun. */
export const begun = () => Object.keys(all().of);

export function useLook(target: string): Look | null {
  useSyncExternalStore((watcher) => {
    watchers.add(watcher);
    return () => watchers.delete(watcher);
  }, all);
  useEffect(() => begin(target), [target]);
  return lookOf(target);
}
