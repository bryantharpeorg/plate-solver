// The collimation check: the main mirror, judged on the ring of light that an artificial star makes out of focus. The
// console reads the ring, and here is what is said of it and what the hands are to do. Pure, like the guide.
import type { CollimationAdvice, CollimationRun } from "./api";
import { camera, type Facts, type View } from "./guide";
import type { Gear } from "./gear";
import { join, sentence } from "./words";

/** For so long after it began a result is tonight's. */
const TONIGHT_S = 12 * 3600;

/** The check as the console has it, where it offers one and there is a camera in the focuser. */
export const collimation = (f: Facts) => (camera(f) ? (f.imaging?.collimation ?? null) : null);

/** The last check, if there has been one tonight. One that is running is its own. */
function tonight(f: Facts): CollimationRun | null {
  const run = collimation(f);
  return run == null || run.state === "idle" || (run.state === "ended" && f.now - run.since >= TONIGHT_S) ? null : run;
}

/** "Good" or "1.6 mm off", once the mirror has been read. */
const off = (run: CollimationRun) => `${run.off_mm!.toFixed(1)} mm off`;
const verdict = (run: CollimationRun) => (run.good ? `Good, ${off(run)}` : off(run));

/** Its row on Start, below the parts. It is never part of what makes the telescope ready. */
export function collimationRow(f: Facts): Pick<Gear, "name" | "state" | "words"> | null {
  if (collimation(f) == null) return null;
  const run = tonight(f);
  const read = run?.state === "ended" && run.off_mm != null ? run : null;
  return {
    name: "Collimation",
    state: read == null ? "ahead" : read.good ? "up" : "look",
    words: read == null ? "Optional" : read.good ? "Good" : off(read),
  };
}

/** How much of the last turn the next one is to be. */
export function amount(times: number): string {
  if (times < 0.35) return "a little.";
  if (times < 0.75) return "half as much.";
  if (times < 1.5) return "about as much.";
  if (times < 2.5) return "about twice as much.";
  if (times < 3.5) return "about three times as much.";
  return "a good deal more.";
}

/** What the hands are to do with a ring that stands still. */
function advised(run: CollimationRun, { do: what, times = 1 }: CollimationAdvice): [title: string, line: string] {
  switch (what) {
    case "through":
      return [
        "Now the other side of sharp",
        "Turn the focuser slowly through the sharp point, and on the same way until the ring is as wide again. Leave the knobs.",
      ];
    case "centre":
      return [off(run), "Bring the star back to the middle by hand."];
    case "uneven":
      return [
        `${off(run)}, but not sure`,
        "Turn the focuser through the sharp point once more, and read both sides again.",
      ];
    case "lock":
      return [`Good, ${off(run)}`, "Tighten the locks and see that it stays good."];
    case "turn":
      return [off(run), "Turn any one knob of the main mirror a little."];
    case "other":
      return [off(run), "That knob has done its part. Now turn another one a little."];
    case "on":
      return [off(run), `That was the right way. Same knob, on by ${amount(times)}`];
    case "back":
      return [off(run), `That was too far, or the wrong way. Same knob, back by ${amount(times)}`];
  }
}

/** While it runs: what the last photo showed, and what to do about that. */
function runningView(f: Facts, run: CollimationRun): View {
  const done: View["main"] = { deed: "collimate.stop", label: "Done" };
  const say = (title: string, line: string, tone: View["tone"] = "warn"): View => ({
    title,
    line,
    tone,
    main: done,
    more: [],
  });
  const settling = () => say("Hands off for a moment", "Waiting for the star to stand still.", "plain");
  switch (run.reading) {
    case "starting":
      return say("Looking for the star", "The first photos are on their way.", "plain");
    case "no_star":
      return say("No star in the picture", "Point the telescope at it by hand. The finder camera can help.");
    case "too_small":
      return run.side === "other"
        ? say("Keep turning the same way", "Until the star is a wide ring again.")
        : say("Turn the focuser further", "The star has to be a wide ring, not a point.");
    case "too_large":
      return say("Turn the focuser back a little", "The ring is too wide to read.");
    case "edge":
      return say("Bring the star to the middle", "It is at the edge of the picture.");
    case "too_bright":
      return say("The star is too bright", "The next photos are shorter.");
    case "unclear":
      return say("The ring isn't clear", "Look for dew, or for something in the way.");
    case "settling":
      return settling();
    case "moving":
      return f.session?.track?.wanted === true
        ? {
            ...say("The star is moving", "An artificial star stands still, so turn tracking off."),
            more: [{ deed: "track.off", label: "Turn tracking off" }],
          }
        : say("The star is moving", "Wait for the wind to drop. A real star needs tracking.");
    case "settled": {
      if (run.advice == null) return settling();
      const [title, line] = advised(run, run.advice);
      return say(title, line, run.advice.do === "lock" ? "good" : "plain");
    }
  }
}

const RESTORE = "The camera's settings could not be put back.";

/** All of it: before it has begun, while it runs, and what it came to. */
export function collimateView(f: Facts): View {
  const run = tonight(f);
  if (run?.state === "running") return runningView(f, run);
  const start: View["main"] = { deed: "collimate.start", label: "Start checking" };
  if (run?.ended_reason === "failed")
    return {
      title: "The check came to nothing",
      line: join(sentence(run.error ?? "The camera did not answer"), run.restore_error != null && RESTORE),
      tone: "warn",
      main: start,
      more: [],
    };
  const restore = run?.restore_error != null && RESTORE;
  if (run?.off_mm != null)
    return {
      title: verdict(run),
      line: join("Take the extension tube out if you used one, then focus on the sky.", restore),
      tone: run.good ? "good" : "plain",
      main: { deed: "go.focus", label: "Go to focus" },
      more: [{ deed: "collimate.start", label: "Check again" }],
    };
  return {
    title: "Collimate the main mirror",
    line: join("Set the secondary with the laser first. Then point at the artificial star by hand.", restore),
    tone: "plain",
    main: start,
    more: [],
  };
}
