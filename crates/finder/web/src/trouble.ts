// What speaks up by itself. Whoever looks at one thing is told in a line when something else goes wrong, the worst of it
// first. A tap leads to where it is told what to do about it, and then the line has been heard: it leaves a mark beside
// the dots, and is only said again once it has been over for a while. Pure, like the guide.
import { planActive } from "./api";
import { dewTroubles } from "./dew";
import {
  blind,
  chilliness,
  DARK_DEG,
  gone,
  LOW,
  NO_STARS_S,
  room,
  runsOn,
  starless,
  sunlight,
  unpowered,
  unsure,
  type Part,
} from "./gear";
import { camera, planOver, pushOnly, running, type Facts } from "./guide";
import { underfoot } from "./position";
import { capital, celsius, clock, span } from "./words";

export interface Trouble {
  id: string;
  words: string;
  /** Whose page tells more. */
  part: Part;
  /** The mark it leaves beside the dots, and how that is read out. Of what is only good to know it leaves none. */
  mark?: { state: "down" | "look"; words: string };
  /** A screen whose own title has these words says as much by itself. */
  told: RegExp;
}

/** What this phone remembers of them. */
export interface Heard {
  /** When the telescope's computer was last seen to run on mains: that it does no more is news once, and a battery is not. */
  mains: number;
  /** The lines that were heard, and when each was last still so. */
  off: Record<string, number>;
}
export const UNHEARD: Heard = { mains: 0, off: {} };

/** The disk is as good as full once it has room for no more than this, in seconds. */
const LITTLE_S = 1800;
/** What was over for so long is something new when it comes again, in seconds. */
const OVER_S = 60;
/** How well a phone has to remember when that was. It is written down each time. */
const NOTED_S = 15;
/** Seen on mains longer ago than this, it was another night. */
const NIGHT_S = 12 * 3600;

const down = (words: string) => ({ state: "down" as const, words });
const look = (words: string) => ({ state: "look" as const, words });

/** Everything that is wrong now, the worst of it first. */
export function troubles(f: Facts, { mains }: Heard): Trouble[] {
  // Whoever has put the telescope away switches things off.
  const morning = (sunlight(f)?.rising && sunlight(f)!.alt > DARK_DEG) || planOver(f) != null;
  const dew = dewTroubles(f, morning);
  // Its page says what helps the mount and the cameras then, too.
  const first = dew[0]?.id === "dew.vanished";
  return [
    ...(first ? dew : []),
    ...(morning ? [] : gear(f)),
    ...cold(f),
    ...computer(f, mains),
    ...(first ? [] : dew),
    ...(morning ? [] : stars(f)),
  ];
}

/** Parts that had answered and are gone. Without the telescope's computer nobody can tell of the others. */
function gear(f: Facts): Trouble[] {
  if (gone(f, "scope_node") && blind(f))
    return [
      {
        id: "computer",
        words: "The finder camera is gone",
        part: "computer",
        mark: down("Finder camera: not found"),
        told: /find the finder camera/i,
      },
    ];
  if (gone(f, "scope_node"))
    return [
      {
        id: "computer",
        words: "The computer is silent",
        part: "computer",
        mark: down("Telescope computer: not answering"),
        told: /can't reach|computer/i,
      },
    ];
  const out: Trouble[] = [];
  const lost = (id: string, key: string, words: string, part: Part, name: string, told: RegExp) =>
    gone(f, key) && out.push({ id, words, part, mark: down(name), told });
  if (unpowered(f) && gone(f, "mount"))
    out.push({
      id: "power",
      words: "Is the 12 V off?",
      part: "mount",
      mark: down("The 12 V may be off"),
      told: /12 V/,
    });
  else if (!pushOnly(f)) lost("mount", "mount", "The mount doesn't answer", "mount", "Mount: not answering", /mount/i);
  if (camera(f))
    lost("camera", "imaging_camera", "The camera doesn't answer", "camera", "Camera: not answering", /camera/i);
  lost("finder", "finder_camera", "No pictures from the finder", "finder", "Finder camera: no pictures", /finder/i);
  return out;
}

function cold(f: Facts): Trouble[] {
  const { now, how } = (camera(f) ? chilliness(f) : null) ?? { now: 0, how: null };
  // Then the mount has said so.
  if ((how !== "warm" && how !== "stuck") || (unpowered(f) && gone(f, "mount"))) return [];
  const words = how === "warm" ? `The camera isn't cold: ${celsius(now)}` : `The camera is stuck: ${celsius(now)}`;
  const mark = look(how === "warm" ? "Camera: not cold" : `Camera: stuck at ${celsius(now)}`);
  return [{ id: "cold", words, part: "camera", mark, told: /cold|stuck/i }];
}

function computer(f: Facts, mains: number): Trouble[] {
  const [left, on] = [room(f), runsOn(f)];
  const out: Trouble[] = [];
  if (left != null && left < LITTLE_S)
    out.push({
      id: "room",
      words: left > 0 ? `Room for ${span(left)} of photos` : "The disk is full",
      part: "computer",
      mark: look("Its disk is almost full"),
      told: /disk|room/i,
    });
  if (on?.mains === false && on.left != null && on.left <= LOW)
    out.push({
      id: "low",
      words: `The computer's battery: ${on.left}%`,
      part: "computer",
      mark: look(`Its battery: ${on.left}%`),
      told: /battery/i,
    });
  else if (on?.mains === false && Math.abs(f.now - mains) < NIGHT_S)
    out.push({
      id: "battery",
      words: `Computer on battery${on.left != null ? `, ${on.left}%` : ""}`,
      part: "computer",
      told: /battery/i,
    });
  return out;
}

/** A cloud, or dew. A photograph says that itself, by its own photos. */
function stars(f: Facts): Trouble[] {
  const dark = (sunlight(f)?.alt ?? 0) <= DARK_DEG;
  if (!dark || running(f) != null || gone(f, "finder_camera") || starless(f) < NO_STARS_S) return [];
  const words = `No stars for ${span(starless(f))}`;
  return [{ id: "stars", words, part: "finder", mark: look(`Finder camera: no stars`), told: /stars|match/i }];
}

/** One more look at them, and what is remembered then. */
export function listened(before: Heard, f: Facts): Heard {
  // Until everything has answered nobody can tell what is over.
  if (f.session == null || f.status == null || f.imaging == null) return before;
  const on = new Set(troubles(f, before).map((t) => t.id));
  // On a page that has just been opened again nothing counts as gone for a while. What was heard before stays heard.
  const early = unsure(f);
  // Nor does what the accessories were, until they have been answered as well.
  const open = (id: string) => early || (f.accessories == null && id.startsWith("dew."));
  const fresh = (then: number) => (Math.abs(f.now - then) < NOTED_S ? then : f.now);
  const off = Object.fromEntries(
    Object.entries(before.off)
      .map(([id, last]) => [id, on.has(id) ? fresh(last) : last] as const)
      .filter(([id, last]) => Math.abs(f.now - last) < (open(id) ? NIGHT_S : OVER_S + NOTED_S)),
  );
  const next = { mains: runsOn(f)?.mains ? fresh(before.mains) : before.mains, off };
  return JSON.stringify(next) === JSON.stringify(before) ? before : next;
}

/** Somebody has tapped its line. */
export const hear = (before: Heard, { id }: Trouble, now: number): Heard => ({
  ...before,
  off: { ...before.off, [id]: now },
});

/** What is said now, on a screen with this title. */
export const speaks = (f: Facts, heard: Heard, title: string): Trouble | null =>
  troubles(f, heard).find((t) => heard.off[t.id] == null && !t.told.test(title)) ?? null;

/** The mark beside the dots: something that was heard is still so. */
export const stillSo = (f: Facts, heard: Heard) =>
  troubles(f, heard).find((t) => heard.off[t.id] != null && t.mark != null)?.mark ?? null;

/**
 * A list of targets that waits for its first one on a night with an eyepiece: the chat can change what is in the
 * focuser and leave it on. Hours later it would move and photograph by itself, and until then it lets nobody go anywhere.
 */
export function leftOn(f: Facts): { at: number | null; name: string | null; words: string } | null {
  const plan = f.alone ?? f.plan;
  if (camera(f) || !planActive(plan) || plan!.state === "resting") return null;
  const at = plan!.next?.at ?? null;
  // One target by itself is called no list anywhere else.
  const name = f.alone != null ? underfoot(f.alone.items[0]!.name) : null;
  const words = name != null ? capital(name) : at != null ? "The list" : "Tonight's list";
  return { at, name, words: `${words} ${at != null ? `starts at ${clock(at)}` : "is still on"}` };
}
