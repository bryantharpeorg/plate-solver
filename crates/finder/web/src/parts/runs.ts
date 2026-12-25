// The finished photographs on the telescope's computer, the newest 200 of them, whoever has seen them come: the list, and
// what each is called. The pictures themselves stay there. What this phone keeps of them is a copy, for when that is switched off.
import { useEffect, useSyncExternalStore } from "react";
import { ApiError, getFinishedRuns, type FinishedRun } from "../api";
import type { Night } from "../console";
import { framed, SPOT } from "../framing";
import { placeWas } from "../mosaic";
import { isMoon, plainly } from "../position";
import { SIGHTS } from "../sky/sights";
import { capital } from "../words";

/** One of them. */
export interface Finished {
  /** The photograph's id, by which the rest of the page knows it. */
  run: string;
  /** What it is of, as the console wrote it down. */
  name: string;
  /** What the mosaic is of that it is one panel of. */
  mosaic?: string;
  /** Where it lies on the telescope's computer. */
  folder: string;
  every: boolean;
  began: number;
  at: number;
  photos: number;
  /** How many seconds of light are in it. */
  light: number;
  stretch?: number;
  picture: string;
  fits?: string;
}

function asFinished(it: FinishedRun): Finished {
  return {
    run: it.run ?? it.folder,
    // The name of a folder has only dashes for whatever is no letter.
    name: it.run != null ? (it.target ?? SPOT) : (it.target?.replaceAll("-", " ") ?? SPOT),
    mosaic: it.mosaic,
    folder: `runs/${it.folder}`,
    every: it.keep_subs,
    began: it.started_at,
    at: it.ended_at,
    photos: it.stacked,
    light: it.exposure_s,
    stretch: it.stretch,
    picture: it.picture,
    fits: it.fits,
  };
}

let list: readonly Finished[] = [];
const watchers = new Set<() => void>();
export const getRuns = () => list;
export const useRuns = () =>
  useSyncExternalStore((watcher) => {
    watchers.add(watcher);
    return () => watchers.delete(watcher);
  }, getRuns);
export const finishedRun = (run: string | null | undefined) => list.find((it) => it.run === run);

/** Its picture, small enough for a list. */
export const little = ({ picture }: Finished) => `${picture}?width=160`;

// ---------------------------------------------------------------- what they are called

/** What people call a target, and its number: "Orion Nebula, M42". */
export function named(id: string): string {
  const name = SIGHTS.find((s) => s.id === id)?.name;
  return name ? `${name}, ${id}` : capital(id);
}

/**
 * One panel of a mosaic, by its name, or null. Once it is off the list only its own record says that it was one, and no
 * more which. Its name doesn't tell: the middle one has the target's own, and somebody may have framed another like that.
 */
export function panelName({ plan }: Pick<Night, "plan">, { run, mosaic }: Finished): string | null {
  const item = plan?.items.find((i) => i.saved_runs?.includes(run));
  const of = item?.panel && plan?.mosaics?.[item.panel.mosaic]?.name;
  if (of != null) return `${plainly(of)}, ${placeWas(plan!, item!)}`;
  return mosaic != null ? `One panel of ${plainly(mosaic)}` : null;
}

export const nameOf = (n: Pick<Night, "plan" | "session">, it: Finished): string =>
  panelName(n, it) ?? (isMoon(it.name, n.session?.site, it.began) ? "The Moon" : named(plainly(it.name)));

/** Whether it shows the whole of a target that it can be looked up by: no panel, and no bare spot in the sky. */
export const ofTarget = (n: Pick<Night, "plan">, it: Finished) =>
  framed(it.name)?.of !== null && panelName(n, it) == null;

// ---------------------------------------------------------------- when they are asked for

const AGAIN_MS = 10_000;
let asked = 0;

/** False where the telescope's computer did not answer. */
async function ask(): Promise<boolean> {
  const mine = (asked += 1);
  try {
    const answer = (await getFinishedRuns()).map(asFinished);
    // Asked twice in a row, the later answer counts.
    if (mine === asked && JSON.stringify(answer) !== JSON.stringify(list)) {
      list = answer;
      for (const watcher of watchers) watcher();
    }
    return true;
  } catch (error) {
    // One that answers without a list has none to give.
    return error instanceof ApiError;
  }
}

/** Asks for the list when the page opens, when it comes back to the front, and when a photograph begins or has ended. */
export function useFinishedRuns({ online, imaging }: Night) {
  const { run, stack } = imaging ?? {};
  // Null until the console has said something, which it does only to a page it knows.
  const mark = imaging && `${run?.id} ${run?.ended?.at} ${stack?.id} ${stack?.ended_at}`;
  useEffect(() => {
    if (!online || mark == null) return;
    let late: number | undefined;
    let on = true;
    const go = async () => {
      clearTimeout(late);
      if (!document.hidden && !(await ask()) && on) late = window.setTimeout(() => void go(), AGAIN_MS);
    };
    void go();
    const turned = () => void go();
    document.addEventListener("visibilitychange", turned);
    return () => {
      on = false;
      clearTimeout(late);
      document.removeEventListener("visibilitychange", turned);
    };
  }, [online, mark]);
}
