// What someone has touched on this phone and the console has no need to know: which target's
// picture is on show, how long they want, which light the page is in.
import { useSyncExternalStore } from "react";
import type { Side } from "./darks";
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
  /** A mosaic that is being put together and is not on the list yet. */
  mosaic: Wanted | null;
  /** Whether the telescope puts itself away after a list that goes on from another night, if that was asked for. */
  away: boolean | null;
  /** While a mosaic is photographed: all of its panels fill the window, and the picture of this one is the small one. */
  panels: boolean;
  /** Which ending has been looked at. The next one is news again. */
  seen: string | null;
  /** Darks or flats, whichever is on show there, or null before anybody has looked. */
  side: Side | null;
  /** The last of those whose end has been looked at. */
  sideSeen: string | null;
  /** How long the camera's photos were, before they were set to the length of the last ones to take darks for them. */
  before: number | null;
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
  mosaic: null,
  away: null,
  panels: false,
  seen: null,
  side: null,
  sideSeen: null,
  before: null,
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
