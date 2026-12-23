// What someone has touched on this phone and the console has no need to know: which target's
// picture is on show, how long they want, which light the page is in.
import { useSyncExternalStore } from "react";
import type { Wanted } from "./several";
import type { Tonight } from "./sky/tonight";

export type Filter = "All" | "Nebulae" | "Galaxies" | "Clusters";

export interface Ui {
  /** The target on show in the list, or null for tonight's best. */
  picked: string | null;
  filter: Filter;
  /** What is typed in the search box, or null while it is shut. */
  query: string | null;
  found: Tonight[] | null;
  /** How long to photograph: seconds, null for as long as it is up, undefined until chosen. */
  seconds: number | null | undefined;
  /** The star tapped to line up on, in the finder camera's own pixels. */
  tapped: { frame: number; x: number; y: number } | null;
  /** Where the telescope stands, as typed. */
  site: { lat: string; lon: string };
  /** The arrows move a big step instead of a small one. */
  big: boolean;
  /** The list has been scrolled, so the sheet has come up to give it room. */
  raised: boolean;
  /** What lies over the page. */
  over: "menu" | "camera" | "place" | "picture" | null;
  /** Keep every photo, for finishing the picture on a computer later. */
  keep: boolean;
  /** Tonight's list as it was last changed here, or null while it is only what the console has. */
  several: Wanted[] | null;
  /** Which ending has been looked at. The next one is news again. */
  seen: string | null;
}

const KEEP = "finder.keep";
const kept = () => {
  try {
    return localStorage.getItem(KEEP) !== "false";
  } catch {
    return true;
  }
};

let ui: Ui = {
  picked: null,
  filter: "All",
  query: null,
  found: null,
  seconds: undefined,
  tapped: null,
  site: { lat: "", lon: "" },
  big: false,
  raised: false,
  over: null,
  keep: kept(),
  several: null,
  seen: null,
};
const watchers = new Set<() => void>();

export const getUi = () => ui;
export const useUi = () =>
  useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    () => ui,
  );

export function setUi(change: Partial<Ui>) {
  ui = { ...ui, ...change };
  if (change.keep !== undefined)
    try {
      localStorage.setItem(KEEP, String(change.keep));
    } catch {
      // Holds for this visit.
    }
  for (const watcher of watchers) watcher();
}
