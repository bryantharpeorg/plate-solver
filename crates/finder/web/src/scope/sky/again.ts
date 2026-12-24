// When something that is out for tonight is up again: the first of the coming nights that has some time for it.
import { nightOf, type Place, type Site } from "./astro";
import type { Kind } from "./sights";
import { nearSun, whenUp } from "./tonight";

const DAY = 86400;
/** For less than this it isn't worth a word. Mercury has little more in its best weeks. */
const WORTH_S = 900;
/** The stars are back within a year. Mars can take two to leave the Sun's side. */
const DAYS = 800;

/** When it is high enough again in a dark sky, and whether that is in the second half of that night. */
export interface Again {
  from: number;
  late: boolean;
}

/** `where` gives its place at any time: the planets and the Moon have another by then. */
export function upAgain(
  kind: Kind,
  where: (unix: number) => Place,
  { site, now, minAlt }: { site: Site; now: number; minAlt: number },
): Again | null {
  const tonight = nightOf(site, now);
  // Where the Sun doesn't set these weeks, noon is as good a time to count from as any.
  const from = tonight != null ? (tonight.set + tonight.rise) / 2 : now;
  const on = (day: number): Again | null => {
    const night = nightOf(site, from + day * DAY);
    if (night == null) return null;
    const place = where(night.set);
    const up = nearSun(place, night.set) ? null : whenUp({ kind, ...place }, { site, now: night.set, night, minAlt });
    if (up == null || up.to - up.seen < WORTH_S) return null;
    return { from: up.seen, late: up.seen > (night.set + night.rise) / 2 };
  };
  // The Moon is back within days. The rest stays for weeks once it is, so every fourth night will do to find it, and
  // then the nights before that one.
  for (let day = 1; day <= DAYS; day += day < 8 ? 1 : 4) {
    if (on(day) == null) continue;
    let first = day;
    while (first > 1 && on(first - 1) != null) first -= 1;
    return on(first);
  }
  return null;
}
