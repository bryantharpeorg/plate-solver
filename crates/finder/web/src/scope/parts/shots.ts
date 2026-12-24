// The photographs themselves, whole, kept on this phone. The console has only the last one, and that until the next one
// begins. So each target's best stays here as it came, and so does everything from tonight, to be looked at up close.
import { useEffect, useSyncExternalStore } from "react";
import { getNight, type Night } from "../console";
import { stackOf, wholeOf } from "../guide";
import { SIGHTS } from "../sky/sights";
import { bestRuns, keepPrint, shrink } from "./album";

/** One photograph, by the run that took it: its name begins with the day and the hour. */
export interface Shot {
  run: string;
  /** What it is of, by its number in the list. */
  target: string;
  /** Where it lies on the telescope's computer. */
  folder: string;
  at: number;
  photos: number;
  /** How many seconds of light are in it. */
  light: number;
  jpeg: ArrayBuffer;
}

/** The stack's own picture, once there is one. The console gives it a new number each time it is drawn again. */
export function stackUrl(n: Night): string | null {
  const stack = stackOf(n);
  return stack?.preview != null ? `${stack.preview}&of=${encodeURIComponent(stack.id)}` : null;
}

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
  const shot = here.get(run) ?? (await ask<Shot | undefined>("readonly", (shots) => shots.get(run)).catch(() => null));
  // A browser that runs out of room throws things away without a word.
  if (shot == null) show([...runs].filter((id) => id !== run));
  return shot ?? null;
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
  } catch {
    here.set(shot.run, shot);
  }
  show([...[...runs].filter((run) => !old.includes(run)), shot.run]);
}

// ---------------------------------------------------------------- when

async function keep(url: string, id: string, shot: Omit<Shot, "jpeg">) {
  const answer = await fetch(url);
  const type = answer.headers.get("content-type") ?? "";
  if (!answer.ok || !type.startsWith("image/")) return;
  const jpeg = await answer.arrayBuffer();
  // That address gives whatever the console's last picture is by now.
  if (stackOf(getNight())?.id !== id) return;
  const own = URL.createObjectURL(new Blob([jpeg], { type }));
  const img = new Image();
  img.onload = () => {
    const print = shrink(img, shot.at, shot.photos);
    if (print != null) keepPrint(shot.target, { ...print, run: shot.run });
    URL.revokeObjectURL(own);
  };
  img.src = own;
  await keepShot({ ...shot, jpeg });
}

/** Keeps the picture now and then, small for the list and whole for a closer look, whichever screen is up. */
export function useKeeper(n: Night) {
  const stack = stackOf(n);
  const run = n.imaging?.run;
  const url = stackUrl(n);
  // A panel is a place beside the target, with no name anybody would look it up by. Only the middle one is the target.
  const beside = run != null && wholeOf(n, run.target.name) !== run.target.name;
  const enough = stack != null && url != null && !beside && (stack.stacked >= 20 || stack.state === "ended");
  // Once for each doubling, and once at the end.
  const mark = enough ? `${stack.id} ${stack.state} ${Math.floor(Math.log2(Math.max(1, stack.stacked)))}` : null;
  useEffect(() => {
    if (mark == null || url == null || run == null || stack == null) return;
    const shot = {
      run: run.id,
      target: SIGHTS.find((s) => s.id === run.target.name)?.id ?? run.target.name,
      folder: run.folder ?? `runs/${stack.id}`,
      at: run.ended?.at ?? n.now,
      photos: stack.stacked,
      light: stack.exposure_s,
    };
    // The last one of a run can be had for a minute only, before a list goes on to its next target.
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
