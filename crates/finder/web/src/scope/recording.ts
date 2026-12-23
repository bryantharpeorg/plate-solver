// A recording: what the finder camera sees and where the telescope points, kept for testing at home. It runs beside
// everything else and takes nothing from it. Here is what is said of it. Pure, like the guide.
import type { SessionRecording } from "../api";
import { stirring, type Facts } from "./guide";
import { clock, count } from "./words";

/** The console ends one by itself after this many of the finder camera's pictures. */
const MOST = 3600;
/** How many full-size pictures are kept at one press. */
export const FULL_SIZE = 3;
/** One that ended longer ago than a night is nobody's news. */
const NIGHT_S = 12 * 3600;

export const recording = (f: Facts) => f.session?.recording?.on === true;

/** Its line in the menu. */
export function recordingNote(f: Facts): string {
  const r = f.session?.recording;
  if (r?.on) return `On since ${clock(r.since)}`;
  return recordingNews(f) != null ? "Ended by itself" : "What the finder sees, for testing at home";
}

/** It has ended, and nobody ended it. That is news to everybody who has not looked since. */
export function recordingNews(f: Facts): { id: string; words: string } | null {
  const r = f.session?.recording;
  if (r?.ended_reason == null || r.on || r.ended_reason === "stopped" || f.now - r.since > NIGHT_S) return null;
  return { id: r.folder, words: r.ended_reason === "limit" ? "The recording is full" : "The recording has stopped" };
}

/** Everything there is to say of it, line by line: what it is for, how far it has got, or what became of it. */
export function recordingLines(f: Facts): string[] {
  const r = f.session?.recording;
  if (r == null) return ["It keeps what the finder camera sees and where the telescope points, for testing at home."];
  if (!r.on) return [...ENDED[r.ended_reason ?? "stopped"], ...keptIn(r)];
  if (r.frames === 0) return [`On since ${clock(r.since)}. No picture has come yet.`];
  const lasts = f.now - r.since;
  // The first few say little about how fast they come.
  const full = lasts > 60 ? r.since + (lasts * MOST) / r.frames : null;
  return [
    `On since ${clock(r.since)}: ${count(r.frames, "picture")}, ${r.solves.toLocaleString("en-US")} of them matched. ` +
      `It ends by itself at ${MOST.toLocaleString("en-US")}${full != null ? `, about ${clock(Math.round(full / 300) * 300)}` : ""}.`,
  ];
}

const ENDED: Record<NonNullable<SessionRecording["ended_reason"]>, string[]> = {
  stopped: [],
  limit: ["It was full, so it ended by itself. Turn it on again for another one."],
  node_restarted: ["It ended when the finder camera started again. Turn it on again for another one."],
  write_failed: ["It ended because it could not be saved. Check that the disk has room."],
};

/** Where to look for it at home, and what is in it. */
function keptIn({ frames, raw, since, folder }: SessionRecording): string[] {
  if (frames === 0) return ["No picture came, so there is nothing in it."];
  const full = raw != null && raw.saved > 0 ? ` and ${count(raw.saved, "full-size one")}` : "";
  return [
    `${count(frames, "picture")}${full} from ${clock(since)} on ${frames > 1 ? "are" : "is"} on the telescope's computer, in this folder:`,
    `recordings/${folder}`,
  ];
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
  const wait = driven
    ? "For full-size pictures the telescope has to stand still, without following the sky."
    : undefined;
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
