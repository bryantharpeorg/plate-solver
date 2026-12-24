// The photographs themselves, whole, kept on this phone. The console has only the last one, and that until the next one
// begins. So each target's best stays here as it came, and so does everything from tonight, to be looked at up close.
import { useEffect, useSyncExternalStore } from "react";
import type { ImagingView } from "../api";
import type { Night } from "../console";
import { pictureOf } from "../done";
import { framed, itself } from "../framing";
import { isPanel, stackOf } from "../guide";
import { drawnWith, redrawable } from "../look/redraw";
import { useUi } from "../ui";
import { bestRuns, keepPrint, printOf, shrink } from "./album";
import { begin, begun, lookOf } from "./looks";

/** One photograph, by the run that took it: its name begins with the day and the hour. */
export interface Shot {
  run: string;
  /** What it is of, by its number in the list. */
  target: string;
  /** Where it lies on the telescope's computer. */
  folder: string;
  /** Every single photo of it lies there as well. */
  every?: true;
  at: number;
  photos: number;
  /** How many seconds of light are in it. */
  light: number;
  /** How strongly the console had brightened it, where that was not as usual. */
  stretch?: number;
  jpeg: ArrayBuffer;
}

/** How strongly it does that unless somebody has told it something else. */
export const USUAL = 10;

export const stackUrl = (n: Night) => pictureOf(stackOf(n));
/**
 * The run that took what is in the console's stack. A list goes on to its next target at once, and until that one is
 * photographed the console still has the picture of the one before.
 */
export const takenBy = (n: Night) => n.whose?.run ?? null;

// ---------------------------------------------------------------- where they are kept

const STORE = "shots";

/** Opened anew for each thing it is asked: a phone that was asleep in between has let go of it. */
function ask<T>(mode: IDBTransactionMode, what: (shots: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((yes, no) => {
    const opening = indexedDB.open("finder", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE, { keyPath: "run" });
    opening.onerror = () => no(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      try {
        const turn = db.transaction(STORE, mode);
        const asked = what(turn.objectStore(STORE));
        turn.oncomplete = () => yes(asked.result);
        turn.onabort = () => no(turn.error);
      } catch (trouble) {
        no(trouble);
      }
      // Once that is done, not before.
      db.close();
    };
  });
}

/** In a browser that keeps nothing: until the page closes. */
const here = new Map<string, Shot>();
let runs: ReadonlySet<string> = new Set();
const watchers = new Set<() => void>();
function show(now: Iterable<string>) {
  runs = new Set(now);
  for (const watcher of watchers) watcher();
}
void ask("readonly", (shots) => shots.getAllKeys()).then(
  (keys) => show([...runs, ...keys.map(String)]),
  () => undefined,
);

/** Which photographs there are here, by their runs. */
export const useShots = () =>
  useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    () => runs,
  );
export const getShots = () => runs;

export async function shotOf(run: string): Promise<Shot | null> {
  const read = () => ask<Shot | undefined>("readonly", (shots) => shots.get(run));
  try {
    // A phone that has only just woken up may refuse once.
    const shot = here.get(run) ?? (await read().catch(read));
    // A browser that runs out of room throws things away without a word.
    if (shot == null) show([...runs].filter((id) => id !== run));
    return shot ?? null;
  } catch {
    // Nobody can say that it is gone.
    return null;
  }
}

/** A day before, the way a run's name begins. */
const dayBefore = (at: number) => new Date((at - 86_400) * 1000).toISOString().slice(0, 19).replaceAll(":", "-");

/** Keep it, and let go of what is neither the best of its target nor from the last day. */
export async function keepShot(shot: Shot) {
  const [best, day] = [bestRuns(), dayBefore(shot.at)];
  const old = [...runs].filter((run) => run < day && !best.has(run));
  try {
    await ask("readwrite", (shots) => {
      for (const run of old) shots.delete(run);
      return shots.put(shot);
    });
    here.delete(shot.run);
  } catch {
    here.set(shot.run, shot);
  }
  show([...[...runs].filter((run) => !old.includes(run)), shot.run]);
}

/** Make its small copy for the list, which looks as somebody wants to see that target. */
function shrunk({ jpeg, ...shot }: Shot) {
  const own = URL.createObjectURL(new Blob([jpeg], { type: "image/jpeg" }));
  drawnWith(own, shot.stretch ?? USUAL);
  const img = new Image();
  img.onload = () => {
    begin(shot.target);
    const [look, drawn] = [lookOf(shot.target), redrawable(img)];
    drawn?.draw(look);
    const print = shrink(drawn?.shown() ?? img, shot.at, shot.photos);
    if (print != null) keepPrint(shot.target, { ...print, light: shot.light, run: shot.run, look: look ?? undefined });
    URL.revokeObjectURL(own);
  };
  img.src = own;
}

/** Make those anew that do not look so any more. That may be of another photograph than the one that was up close. */
async function follow() {
  for (const target of begun()) {
    const { run, look } = printOf(target) ?? {};
    if (run == null || JSON.stringify(look) === JSON.stringify(lookOf(target) ?? undefined)) continue;
    const shot = await shotOf(run);
    if (shot != null) shrunk(shot);
  }
}

// ---------------------------------------------------------------- when

/** The last one that came of the run that is on. */
let latest: Omit<Shot, "jpeg"> | null = null;

/** A connection that has said nothing for so long never will. The next one may. */
const PATIENCE_MS = 20_000;

async function keep(url: string, id: string, shot: Omit<Shot, "jpeg">) {
  const signal = AbortSignal.timeout(PATIENCE_MS);
  const answer = await fetch(url, { signal });
  if (!answer.ok || !answer.headers.get("content-type")?.startsWith("image/")) return;
  // That address gives the console's last picture, whichever that is by now, and this page may not have heard of the next
  // one yet. It is asked while the picture still comes over the link: by the end of that the next one may be on.
  const now = fetch("/api/imaging", { signal }).then((word) => {
    if (!word.ok) throw new Error(word.statusText);
    return word.json() as Promise<ImagingView>;
  });
  const [{ stack }, jpeg] = await Promise.all([now, answer.arrayBuffer()]);
  if (stack?.id !== id) return;
  // A later one may have got here first.
  if (latest?.run === shot.run && latest.photos > shot.photos) return;
  latest = shot;
  shrunk({ ...shot, jpeg });
  await keepShot({ ...shot, jpeg });
}

/** Keeps the picture now and then, small for the list and whole for a closer look, whichever screen is up. */
export function useKeeper(n: Night) {
  const [run, stack] = [takenBy(n), n.imaging?.stack];
  const url = pictureOf(stack);
  if (stack != null && url != null) drawnWith(url, stack.options.stretch);
  // A panel shows a part of the target, and only the middle one goes by its name. As somebody has framed it, it is still
  // the target. A bare spot has no name anybody would look it up by.
  const at = run != null ? framed(run.target.name) : null;
  const beside = at != null && (at.of == null || isPanel(n, run!));
  const enough = stack != null && url != null && !beside && (stack.stacked >= 20 || stack.state === "ended");
  // Until the console has said what time it is, there is only this phone's own clock, and by that tonight may be long ago.
  const dated = n.session != null;
  // Once for each doubling, and once at the end.
  const mark =
    enough && dated ? `${stack.id} ${stack.state} ${Math.floor(Math.log2(Math.max(1, stack.stacked)))}` : null;
  const up = useUi().over.includes("picture");
  useEffect(() => {
    if (up) return;
    // Somebody is done with it. The page has come back by then, and can wait for as long as this takes.
    const late = setTimeout(() => void follow(), 300);
    return () => clearTimeout(late);
  }, [up]);
  useEffect(() => {
    if (mark == null || url == null || run == null || stack == null) return;
    const shot = {
      run: run.id,
      target: itself(run.target.name),
      folder: run.folder ?? `runs/${stack.id}`,
      every: run.settings.keep_subs || undefined,
      at: run.ended?.at ?? n.now,
      photos: stack.stacked,
      light: stack.exposure_s,
      stretch: stack.options.stretch !== USUAL ? stack.options.stretch : undefined,
    };
    // The last one of a run can be had for a minute only.
    let wanted = true;
    const go = (): Promise<void> =>
      keep(url, stack.id, shot).catch(async () => {
        await new Promise((again) => setTimeout(again, 5000));
        if (wanted) return go();
      });
    void go();
    return () => {
      wanted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mark]);
}
