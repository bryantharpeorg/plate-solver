// What to call a place in the sky that was typed in by its numbers, where it is one of a night's list: by the best known
// thing in its picture. Several rows of numbers tell nobody what is photographed when. Pure, like the guide.
import { plainly, positionOf } from "../position";
import { separation } from "./astro";
import { SIGHTS } from "./sights";

/**
 * Known by name, and yet no target of this page's own. The console's table lacks the Medusa Nebula, and nobody goes to
 * NGC 2023 for itself. Degrees, J2000.
 */
const OTHERS: [name: string, ra: number, dec: number][] = [
  ["NGC 2023", 85.40996, -2.25903],
  ["Medusa Nebula", 112.26125, 13.24667],
];
const KNOWN = [...SIGHTS.map(({ id, name, ra, dec }) => [name || id, ra, dec] as const), ...OTHERS];

/** Half the short side of the camera's picture: that near its middle it is in the picture, whichever way the camera sits. */
const REACH_DEG = 0.25;

/** The known thing nearest to a place that has no name of its own. Null for a name like any other, and with nothing near. */
export function nearby(name: string): string | null {
  const at = positionOf(name);
  if (at == null) return null;
  const [first] = KNOWN.map(([called, ra, dec]) => ({ called, off: separation(at.ra, at.dec, ra, dec) }))
    .filter(({ off }) => off <= REACH_DEG)
    .sort((a, b) => a.off - b.off);
  return first?.called ?? null;
}

/** What one of a list is called within a line: "M42", "Horsehead Nebula", or its numbers where nothing known is near. */
export const listName = (name: string) => nearby(name) ?? plainly(name);
