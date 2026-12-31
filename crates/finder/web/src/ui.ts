// What someone has touched on this phone and the console has no need to know: which target's
// picture is on show, how long they want, which light the page is in.
import { useSyncExternalStore } from "react";
import type { Then } from "./alone";
import type { Bare } from "./bare";
import type { Alike, Before, Side } from "./darks";
import type { Last } from "./each";
import type { Framings } from "./framing";
import type { Was } from "./recording";
import type { Wanted } from "./several";
import type { Tonight } from "./sky/tonight";
import { UNHEARD, type Heard } from "./trouble";
import type { Dragged, Taken } from "./viewfinder";

export type Filter = "All" | "Nebulae" | "Galaxies" | "Clusters";

/** What can lie over the page: what is behind the dots, the telescope's parts, and what is opened from there. */
export type Lying =
  | "menu"
  | "computer"
  | "mount"
  | "finder"
  | "finderline"
  | "camera"
  | "dew"
  | "address"
  | "place"
  | "photo"
  | "recording"
  | "photographs"
  | "picture";

/** A star in the finder's picture that the eyepiece had in its middle when it was tapped. */
export interface Tapped {
  /** Where the newest picture has it, in the finder camera's own pixels. */
  frame: number;
  x: number;
  y: number;
  /** Where the tap found it, and when a picture last had it about there. */
  from: readonly [x: number, y: number];
  seen: number;
}

export interface Ui {
  /** The target on show in the list, or null for tonight's best. */
  picked: string | null;
  filter: Filter;
  /** What is typed in the search box, or null while it is shut. */
  query: string | null;
  found: Tonight[] | null;
  /** The telescope's computer did not answer the search that is typed. */
  unanswered: boolean;
  /** How long to photograph: seconds, null for as long as it is up, undefined until chosen. */
  seconds: number | null | undefined;
  /** The hour somebody typed for its end in place of that, or null. */
  until: number | null;
  /** What is to come after that hour, where somebody has said so. Otherwise it goes by the hour. */
  then: Then | null;
  /** The photo that the viewfinder shows. Its picture can take some seconds longer to come than word of it. */
  shown: Taken | null;
  /** The star tapped to line up on. */
  tapped: Tapped | null;
  /** Where the telescope stands, as typed, and how low it goes there: null for as low as it did. */
  site: { lat: string; lon: string; low: number | null };
  /** Where the telescope's computer is, and the code it asks for, as typed. */
  home: { address: string; code: string };
  /** The arrows move a big step instead of a small one. */
  big: boolean;
  /** Something else in the eyepiece's view whose name was tapped. */
  named: string | null;
  /** The list has been scrolled, so the sheet has come up to give it room. */
  raised: boolean;
  /** What lies over the page: what was opened first, what was opened from there, and so on. The last is on top. */
  over: readonly Lying[];
  /** The photograph that is up close: what it is of and the run that took it, where that is known. */
  shot: { target: string; run?: string } | null;
  /** A photo that lies on its side lies the other way round: somebody saw it standing on its head. One for all. */
  upright: boolean;
  /** Keep every photo, for finishing the picture on a computer later. */
  keep: boolean;
  /**
   * How the photos of the last photograph were taken. The console forgets that whenever it is switched off, but for a
   * night's list, which keeps its own.
   */
  last: Last | null;
  /** The last plain stack: what it is of, and when it is to end if it was begun here. The console knows neither. */
  bare: Bare | null;
  /** Tonight's list as it was last changed here, or null while it is only what the console has. */
  several: Wanted[] | null;
  /** A mosaic that is being put together and is not on the list yet. */
  mosaic: Wanted | null;
  /**
   * Whether the telescope puts itself away after a list that goes on from another night, if that was asked for, and when
   * that night was over: of any other it says nothing.
   */
  away: { after: number; on: boolean } | null;
  /**
   * The mosaic on tonight's list whose panels fill the window, with the picture of what is on in the corner, and the
   * photograph during which somebody wanted to see them.
   */
  panels: { of: string; run: string | null } | null;
  /** The night whose list was stopped to be changed, by when it ends. It goes on after that. */
  held: number | null;
  /** Which ending has been looked at. The next one is news again. */
  seen: string | null;
  /** Darks or flats, whichever is on show there, or null before anybody has looked. */
  side: Side | null;
  /** What became of the last of those, once somebody has looked at it and gone on. It is no news any more. */
  sideSeen: string | null;
  /** The same of a recording that ended by itself. */
  recordingSeen: string | null;
  /** The recording that was on when the console last spoke of one. */
  recordingWas: Was | null;
  before: Before | null;
  alike: Alike | null;
  /** What spoke up by itself and was heard. */
  heard: Heard;
  /** How each target was framed tonight. */
  framings: Framings;
  /** The camera's photo that was moved aside with a finger, and what has become of that. */
  dragged: Dragged | null;
}

/** What is still to be known after this phone has dropped the page, and what it is called there. */
const KEPT = {
  upright: "finder.upright",
  keep: "finder.keep",
  last: "finder.last",
  bare: "finder.bare",
  away: "finder.away",
  sideSeen: "finder.side",
  recordingSeen: "finder.recording",
  recordingWas: "finder.recording.on",
  before: "finder.before",
  alike: "finder.alike",
  heard: "finder.said",
  framings: "finder.framed",
} as const;
function kept<K extends keyof typeof KEPT>(part: K, otherwise: Ui[K]): Ui[K] {
  try {
    return (JSON.parse(localStorage.getItem(KEPT[part]) ?? "null") as Ui[K] | null) ?? otherwise;
  } catch {
    return otherwise;
  }
}

let ui: Ui = {
  picked: null,
  filter: "All",
  query: null,
  found: null,
  unanswered: false,
  seconds: undefined,
  until: null,
  then: null,
  shown: null,
  tapped: null,
  site: { lat: "", lon: "", low: null },
  home: { address: "", code: "" },
  big: false,
  named: null,
  raised: false,
  over: [],
  shot: null,
  upright: kept("upright", false),
  keep: kept("keep", true),
  last: kept("last", null),
  bare: kept("bare", null),
  several: null,
  mosaic: null,
  away: kept("away", null),
  panels: null,
  held: null,
  seen: null,
  side: null,
  sideSeen: kept("sideSeen", null),
  recordingSeen: kept("recordingSeen", null),
  recordingWas: kept("recordingWas", null),
  before: kept("before", null),
  alike: kept("alike", null),
  heard: kept("heard", UNHEARD),
  framings: kept("framings", {}),
  dragged: null,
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
  for (const part of Object.keys(KEPT) as (keyof typeof KEPT)[])
    if (change[part] !== undefined)
      try {
        localStorage.setItem(KEPT[part], JSON.stringify(change[part]));
      } catch {
        // Holds for this visit.
      }
  for (const watcher of watchers) watcher();
}

/** Open something over the page, or over what lies there already. */
export const open = (what: Lying) => setUi({ over: [...ui.over, what] });
/** One level back. */
export const back = () => setUi({ over: ui.over.slice(0, -1) });
/** All the way back, to the night. */
export const close = () => setUi({ over: [] });
