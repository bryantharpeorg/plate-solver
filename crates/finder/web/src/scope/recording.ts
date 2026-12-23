// A recording: what the finder camera sees and where the telescope points, kept for testing at home. It runs beside
// everything else and takes nothing from it. Here is what is said of it. Pure, like the guide.
import type { SessionRecording } from "../api";
import { stirring, type Facts } from "./guide";
import { clock, count, span } from "./words";

/** The console ends one by itself after the finder camera has looked at the sky this many times. */
const MOST = 3600;
/** How many full-size pictures are kept at one press. */
export const FULL_SIZE = 3;
/** One that ended longer ago than a night is nobody's news. */
const NIGHT_S = 12 * 3600;
/** The finder camera looks every two seconds at least. After this long without a word it is not looking. */
const SILENT_S = 15;

/** What this phone remembers of one that is on. A console that was started again knows nothing of it. */
export type Was = Pick<SessionRecording, "folder" | "since">;
type Latest = Was & {
  on: boolean;
  frames?: number;
  ended_reason?: NonNullable<SessionRecording["ended_reason"]> | "console_restarted";
};

function latest({ session, now }: Facts, was: Was | null): Latest | null {
  if (session?.recording != null) return session.recording;
  if (session == null || was == null || now - was.since > NIGHT_S) return null;
  return { ...was, on: false, ended_reason: "console_restarted" };
}

export const recording = (f: Facts) => f.session?.recording?.on === true;

/** Its line in the menu. */
export function recordingNote(f: Facts, was: Was | null): string {
  const r = latest(f, was);
  if (r?.on) return `On since ${clock(r.since)}`;
  return recordingNews(f, was) != null ? "Ended by itself" : "What the finder sees, for testing at home";
}

/** It has ended, and nobody ended it. That is news to everybody who has not looked since. */
export function recordingNews(f: Facts, was: Was | null): { id: string; words: string } | null {
  const r = latest(f, was);
  if (r?.ended_reason == null || r.on || r.ended_reason === "stopped" || f.now - r.since > NIGHT_S) return null;
  return { id: r.folder, words: r.ended_reason === "limit" ? "The recording is full" : "The recording has stopped" };
}

/** Everything there is to say of it, line by line: what it is for, how far it has got, or what became of it. */
export function recordingLines(f: Facts, was: Was | null): string[] {
  const r = latest(f, was);
  if (r == null) return ["It keeps what the finder camera sees and where the telescope points, for testing at home."];
  if (!r.on) return [...ENDED[r.ended_reason ?? "stopped"], ...keptIn(r)];
  const [since, frames, lasts] = [`On since ${clock(r.since)}`, r.frames ?? 0, f.now - r.since];
  if (frames === 0) return [`${since}. No picture has come yet.`];
  const full = Math.floor((100 * frames) / MOST);
  const far = full > 0 ? `${since}, ${full}% full.` : `${since}.`;
  const silent = f.session?.node?.last_frame_age_s ?? 0;
  if (silent > SILENT_S) return [`${far} Nothing has come from the finder camera for ${span(silent)}.`];
  // The first few say little about how fast they come.
  if (lasts < 60) return [`${far} It ends by itself when it is full.`];
  return [`${far} It ends by itself about ${clock(Math.ceil((r.since + (lasts * MOST) / frames) / 60) * 60)}.`];
}

const AGAIN = "Turn it on again for another one.";
const ENDED: Record<NonNullable<Latest["ended_reason"]>, string[]> = {
  stopped: [],
  limit: [`It was full, so it ended by itself. ${AGAIN}`],
  node_restarted: [`It ended when the finder camera started again. ${AGAIN}`],
  console_restarted: [`It ended when the telescope's computer started again. ${AGAIN}`],
  write_failed: ["It ended because it could not be saved. Check that the disk has room."],
};

/** Where to look for it at home. */
function keptIn({ frames, since, folder }: Latest): string[] {
  if (frames === 0) return ["No picture came, so there is nothing in it."];
  return [`It began at ${clock(since)} and is on the telescope's computer, in this folder:`, `recordings/${folder}`];
}

/**
 * The full-size pictures that can be kept with it, which the console only takes from the finder camera while nothing
 * drives the telescope. Following the sky does, too.
 */
export function fullSize(f: Facts): { words: string; ready: boolean; line?: string } {
  const { recording: r, track, mount, axis_move } = f.session ?? {};
  const raw = r?.raw;
  if (raw != null && raw.error == null && raw.saved < raw.wanted)
    return { words: `${raw.saved} of ${raw.wanted}`, ready: false };
  const driven =
    stirring(f) ||
    mount?.moving === true ||
    axis_move?.state === "moving" ||
    (track != null && DRIVES.has(track.state));
  const got =
    raw == null ? undefined : raw.error == null ? `${count(raw.saved, "full-size picture")} kept.` : short(raw);
  const what = got == null ? "full-size pictures" : "more";
  const wait = driven ? `For ${what} the telescope has to stand still, without following the sky.` : undefined;
  return { words: `Keep ${FULL_SIZE}`, ready: !driven, line: [got, wait].filter(Boolean).join(" ") || undefined };
}
const DRIVES = new Set(["armed", "tracking", "keyhole_wait"]);

const SHORT: Record<string, string> = {
  "the mount started moving": "the telescope started to move",
  "no raw frame arrived within 15 s": "the next one took too long",
  "this scope node cannot send raw frames": "the telescope's computer is too old a version for them",
};
const short = ({ saved, wanted, error }: NonNullable<SessionRecording["raw"]>) =>
  `Only ${saved} of ${wanted} full-size pictures came: ${SHORT[error!] ?? "the finder camera did not answer"}.`;
