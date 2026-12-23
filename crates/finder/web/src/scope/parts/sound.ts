// A tone for hands that are busy with the focuser: it climbs as the star gets smaller, so
// nobody has to look at the phone. Off until asked for.
import { useSyncExternalStore } from "react";

let ctx: AudioContext | null = null;
const watchers = new Set<() => void>();

export const useSound = () =>
  useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    () => ctx != null,
  );

export function toggleSound() {
  if (ctx != null) {
    void ctx.close();
    ctx = null;
  } else if (typeof AudioContext !== "undefined") {
    ctx = new AudioContext();
    blip(660, 0);
  }
  for (const watcher of watchers) watcher();
}

/** Off the focus screen the sound engine sleeps: left running it would cost battery all night. */
export function rest(asleep: boolean) {
  void (asleep ? ctx?.suspend() : ctx?.resume())?.catch(() => undefined);
}

function blip(hz: number, after: number) {
  if (ctx == null) return;
  const at = ctx.currentTime + after;
  const tone = ctx.createOscillator();
  const loud = ctx.createGain();
  tone.frequency.value = hz;
  loud.gain.setValueAtTime(0, at);
  loud.gain.linearRampToValueAtTime(0.22, at + 0.012);
  loud.gain.exponentialRampToValueAtTime(0.001, at + 0.14);
  tone.connect(loud).connect(ctx.destination);
  tone.start(at);
  tone.stop(at + 0.16);
}

/** One reading as a tone: an octave for every four times smaller, about A3 for a big ring to A5 when sharp. */
export function hear(px: number, found: boolean) {
  const hz = Math.min(1050, Math.max(180, 880 * Math.sqrt(6 / Math.max(1, px))));
  blip(hz, 0);
  if (!found) return;
  blip(hz * 1.25, 0.12);
  blip(hz * 1.5, 0.24);
}

/** A tap in the palm for the two moments that matter: gone past it, and there. */
export function buzz(pattern: number[]) {
  // Browsers allow it only once the page has been touched, and complain otherwise.
  if (navigator.userActivation?.hasBeenActive === false) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Not every phone allows it.
  }
}
