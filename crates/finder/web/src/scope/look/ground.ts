// How bright the page is. By itself it is light in daylight and dark after dusk, by the
// Sun's height where the telescope stands. Red light is someone's own choice and sticks.
import { useEffect, useSyncExternalStore } from "react";
import { altAz, sun, type Site } from "../sky/astro";

export type Ground = "auto" | "light" | "dark" | "red";

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const keep = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // A page opened from a file may not keep anything; the choice still holds while it is open.
  }
};

// The red switch is shared with the console's other page, so one tap serves both.
let chosen: Ground = read("finder.night") === "true" ? "red" : ((read("finder.light") as Ground | null) ?? "auto");
const watchers = new Set<() => void>();

export const useGround = () =>
  useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
    () => chosen,
  );

/** The light that was chosen for when the red one is off. */
export const chosenLight = () => (read("finder.light") as Exclude<Ground, "red"> | null) ?? "auto";

export function chooseGround(ground: Ground) {
  chosen = ground;
  keep("finder.night", String(ground === "red"));
  if (ground !== "red") keep("finder.light", ground);
  for (const watcher of watchers) watcher();
}

/** Dusk, for the page: the Sun four degrees down, when a white page starts to dazzle. Null while nobody knows. */
export function shade(ground: Ground, site: Site | null, unix: number): "light" | "dark" | "red" | null {
  if (ground !== "auto") return ground;
  if (site == null) return null;
  const { ra, dec } = sun(unix);
  return altAz(ra, dec, site, unix).alt > -4 ? "light" : "dark";
}

export function useShade(site: Site | null, unix: number) {
  const now = shade(useGround(), site, unix);
  useEffect(() => {
    // Until the telescope has said where it stands, the page keeps the light it opened in.
    if (now == null) return;
    document.documentElement.dataset.theme = now;
    // The next visit opens in the light this one ended in, before any answer has come.
    if (now !== "red") keep("finder.ground", now);
  }, [now]);
}
