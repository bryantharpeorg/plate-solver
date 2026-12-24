// How long each photo takes while the camera is being focused. The page picks that itself: one second, because whoever
// turns the focuser waits for every photo, and five where one second shows nothing. The console has the same answer to a
// telescope with its cover on, to stars too faint for a second, and to a focus so far out that each star is a wide faint
// ring. So this phone looks for such a ring in every photo. Where it has seen one, turning is what helps, and longer
// photos would only make a slow hand slower. And where it was only the cover, a second is enough once that is off.
import type { ImagingFocusAid, ImagingView } from "../api";
import type { Facts, View } from "./guide";

/** Milliseconds for each photo: the usual, and where that shows nothing. */
export const [SHORT_MS, LONG_MS] = [1000, 5000];

/** One photo without a star can be a gust or a cloud. This many in a row are not. */
const ENOUGH = 3;

/** What the photos of the whole field have shown since the focusing began. */
export interface Search {
  /** The focusing it is about: when it began. */
  since: number;
  /** The last photo that was looked at. */
  frame: number;
  /** How many in a row had nothing in them. */
  blank: number;
  /** What was seen last: a star that the console could follow, or the ring of one that it could not. */
  saw: "star" | "ring" | null;
  /** Shorter photos of these stars have shown nothing. */
  longer: boolean;
  /** Nor had these, until the page asked about the cover. Then there was a star. */
  covered: boolean;
}
export const UNSEARCHED: Search = { since: 0, frame: 0, blank: 0, saw: null, longer: false, covered: false };

/** The focusing begins again with photos of another length. */
export interface Retry {
  /** The one that ends for that, by when it began. */
  of: number;
  /** Milliseconds for each photo of the next one. */
  ms: number;
  /** By then the next one has begun, or none will. */
  until: number;
}

type Aid = ImagingFocusAid | undefined;
const alive = (aid: Aid): aid is ImagingFocusAid => aid != null && aid.state !== "ended";

/** One night, in seconds: the optics and the sky are the same all through it. */
const NIGHT_S = 12 * 3600;

/**
 * How long the photos are to begin with: as long as worked last tonight, or the usual. The console knows that of the
 * last focusing, whoever began it. `faintAt` is when this phone last saw a star that only longer photos had shown.
 */
export function lengthOf({ imaging, setup, now }: Facts, faintAt: number): number {
  if (/changed/.test(setup?.steps.find((s) => s.id === "imaging_focus")?.reason ?? "")) return SHORT_MS;
  const aid = imaging?.focus?.aid;
  if (aid?.ended_reason === "done" && !aid.check && now - aid.since < NIGHT_S)
    return Math.max(SHORT_MS, aid.exposure_ms);
  return Math.abs(now - faintAt) < NIGHT_S ? LONG_MS : SHORT_MS;
}

/**
 * There is something at last. Where the page has asked about the cover by then, that may have been all there was to it,
 * and nobody can say any more that the stars are faint. A ring, though, came with the turning.
 */
function seen(was: Search, saw: "star" | "ring"): Search {
  const asked = was.saw == null && was.blank >= ENOUGH;
  return { ...was, blank: 0, saw, longer: was.longer && !asked, covered: was.longer && asked && saw === "star" };
}

/** One photo more, with the width of the brightest ring in it: null for none, and undefined where it can't be read. */
export function looked(was: Search, since: number, frame: number, width: number | null | undefined): Search {
  if (since !== was.since || frame <= was.frame) return was;
  if (width === undefined) return { ...was, frame };
  return width === null ? { ...was, frame, blank: was.blank + 1 } : { ...seen(was, "ring"), frame };
}

/** How long the photos had better be, where that is worth beginning again for. Null to leave them as they are. */
export function betterLength(search: Search, aid: Aid, held: boolean): number | null {
  if (!alive(aid) || aid.field || aid.since !== search.since) return null;
  if (aid.exposure_ms >= LONG_MS) return search.covered ? SHORT_MS : null;
  // While nothing holds the sky, longer photos would only draw every star out into a line.
  return held && search.saw == null && search.blank >= ENOUGH ? LONG_MS : null;
}

/** The focusing that is about to begin again, if one is: by this page, or by another one that has seen the same. */
function retrying(f: Facts, view: ImagingView, held: boolean): Retry | null {
  const [was, is] = [f.imaging?.focus?.aid, view.focus?.aid];
  const next = alive(is) && is.since !== was?.since;
  // Whoever has let go of it has let go of it.
  if (f.look != null) return null;
  if (f.retry != null) return was?.since === f.retry.of && (next || f.now < f.retry.until) ? f.retry : null;
  const ends = is?.since === was?.since && (is?.ended_reason === "stopped" || is?.field === true);
  const ms = next || ends ? betterLength(f.search ?? UNSEARCHED, was, held) : null;
  return ms != null ? { of: was!.since, ms, until: f.now + 5 } : null;
}

/**
 * The console's answer as the page shows it. Ending and beginning again is one thing to whoever watches, so what was
 * ended for that stays on show until the next one has a photo to show, or comes to nothing.
 */
export function carriedOver(f: Facts, view: ImagingView, held: boolean): ImagingView {
  const [was, is] = [f.imaging?.focus?.aid, view.focus?.aid];
  if (view.focus == null || !alive(was) || retrying(f, view, held) == null) return view;
  const next = is != null && is.since !== was.since;
  // The one that ends may want one last look over the whole field. That is broken off, and not worth a word.
  if (next ? !alive(is) || is.rough_frame != null || is.star != null : alive(is) && !is.field) return view;
  return { ...view, focus: { ...view.focus, aid: was } };
}

/** What is known after one more answer of the console's, of which `shown` is what the page shows. */
export function searched(
  f: Facts,
  view: ImagingView,
  shown: ImagingView,
  held: boolean,
): Pick<Facts, "search" | "retry"> {
  const [aid, was] = [shown.focus?.aid, f.search ?? UNSEARCHED];
  const retry = retrying(f, view, held);
  const rest = { retry: retry?.of === aid?.since ? retry : null };
  if (!alive(aid) || aid.check) return { ...rest, search: was };
  const again = f.retry ?? retry;
  // The photo that is still on show is one of those before it, and is not to be counted once more.
  const fresh = { ...UNSEARCHED, since: aid.since, frame: again ? was.frame : 0, longer: again?.ms === LONG_MS };
  const now = aid.since === was.since ? was : fresh;
  const found = aid.star != null && (now.saw !== "star" || now.blank > 0);
  return { ...rest, search: found ? seen(now, "star") : now };
}

/** What to say while the photos show nothing. Null where there is a ring in them, or where they can't be read. */
export function nothingYet(f: Facts, aid: ImagingFocusAid): Pick<View, "title" | "line" | "tone"> | null {
  const { frame, blank, saw, longer } = f.search?.since === aid.since ? f.search : UNSEARCHED;
  const finding = (line: string) => ({ title: "Finding a star", line, tone: "busy" as const });
  const first = finding(saw == null ? "Taking a first photo of the whole field." : "It lost the last one.");
  if (f.retry != null || (longer && saw == null && blank < ENOUGH))
    return { title: "No stars yet", line: `Trying ${LONG_MS / 1000} s photos.`, tone: "busy" };
  if (blank < ENOUGH) {
    if (aid.rough_frame == null) return first;
    // One photo without it is not the end of a ring.
    if (saw === "ring") return null;
    if (blank > 0) return finding("Nothing in it yet. It takes another.");
    return frame >= aid.rough_frame ? null : first;
  }
  if (saw != null)
    return { title: "Nothing there now", line: "Turn back a little, or wait if it's a cloud.", tone: "warn" };
  // Whoever has seen to the cover by now has a focus that is further out than these photos show.
  const further = blank < 2 * ENOUGH ? "" : " If it is, turn the focuser until something shows.";
  return { title: longer ? "Still no stars" : "No stars yet", line: `Is the cover off?${further}`, tone: "warn" };
}

/** Why it is slow, once there is a star in photos that long. Null where it is not, or is about to be quicker. */
export function slow({ search, retry }: Facts, { since, exposure_ms }: ImagingFocusAid): string | null {
  if (exposure_ms < LONG_MS || retry != null) return null;
  const takes = `ach photo takes ${Math.round(exposure_ms / 1000)} s.`;
  return search?.since === since && search.longer ? `Faint stars here, so e${takes}` : `E${takes}`;
}
