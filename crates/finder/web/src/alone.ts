// A photograph that takes care of itself. To the console it is a night's list with one target on it: with that it goes
// on by itself after a long cloud, a question about the focus or a restart, and at its end it puts the telescope away,
// and it does none of that for a photograph. To whoever asked for it, it is one photograph all the same. So it gets the
// shape of one for the rest of the page, here and nowhere else, and is never called a list. Pure, like the guide.
import { planActive, type ImagingRun, type ImagingView, type PlanItem, type PlanView } from "./api";
import { ownRun } from "./bare";
import { cap } from "./done";
import { exactly } from "./framing";
import { warm } from "./gear";
import { strayed } from "./got";
import { holding, LONGEST_S, LOOK_AT, moving, NIGHT_S, runName, type Act, type Facts, type View } from "./guide";
import { finished } from "./mosaic";
import { begunAt } from "./photographed";
import { capital, clock, count, join } from "./words";

// ---------------------------------------------------------------- what comes after it

/** What comes once it has gone on until its hour: the telescope puts itself away, or it stays on its target. */
export type Then = "away" | "stays";

/** Whoever names an hour before midnight has more to come. Any other is the one for going to bed. */
export const usually = (ends: number): Then => (new Date(ends * 1000).getHours() >= 12 ? "stays" : "away");

const undone = (item: PlanItem) => (item.panel != null ? !finished(item) : !item.done);

/**
 * The console has room for one list, and what each target has got so far is counted there. One that is at work, or has
 * ended tonight with something missing, is not to make room for a photograph.
 */
export const wanted = (plan: PlanView | null | undefined, now: number): boolean =>
  planActive(plan) || (plan?.ended != null && now < (plan.night?.end ?? 0) && plan.items.some(undone));

// ---------------------------------------------------------------- the shape of a photograph

/** A list of one that has been begun. Until then it is tonight's list, and more may come on it. */
const single = (plan: PlanView | null | undefined): plan is PlanView =>
  plan != null && plan.state !== "ready" && plan.items.length === 1 && plan.items[0]!.panel == null;

/** Something else has been photographed since it ended, or another night has come. */
function past({ ended }: PlanView, { run, unfinished_run }: Partial<ImagingView>, now: number): boolean {
  if (ended == null) return false;
  // What went on when the telescope's computer went down has only the name of its folder.
  return now - ended.at >= NIGHT_S || (run?.started_at ?? begunAt(unfinished_run ?? "")) > ended.at;
}

/** The console's last photograph, where it is one of this list. Its two answers are not of the same moment. */
function itsOwn(plan: PlanView, run: ImagingRun | undefined): ImagingRun | undefined {
  const { name, runs } = plan.items[0]!;
  if (run?.by !== "plan" || run.target.name !== name) return undefined;
  return run.state !== "ended" || runs > 0 || plan.current?.run === run.id ? run : undefined;
}

function targetOf({ name }: PlanItem, f: Pick<Facts, "session">): ImagingRun["target"] {
  const { target } = f.session ?? {};
  const same = target != null && exactly(target) === name;
  return same
    ? { id: target.id, name, ra_deg: target.ra_deg, dec_deg: target.dec_deg }
    : { id: name, name, ra_deg: 0, dec_deg: 0 };
}

/** The telescope's computer went down in the middle of it a moment ago. */
const restarted = (plan: PlanView, now: number) =>
  plan.current == null && plan.alerts?.some((a) => a.kind === "restarted" && now - a.at < 120);

/** Why it is over, in the console's word for a photograph. At dawn the list ends one the way a hand does. */
function reason({ ended, items }: PlanView, own: ImagingRun | undefined): string {
  const why = ended!.reason;
  if (/stopped$/.test(why)) return "stopped";
  if (why !== "done" && why !== "night_end") return why;
  if ((items[0]!.saved_runs?.length ?? 0) > 0) return "duration_limit";
  return why === "night_end" ? why : (own?.ended?.reason ?? "too_low");
}

function shape(plan: PlanView, last: ImagingRun | undefined, f: Pick<Facts, "session" | "now">): ImagingRun {
  const own = itsOwn(plan, last);
  // Whoever asked for the list asked for the photograph.
  const by = plan.by ?? "page";
  if (own != null && own.state !== "ended") return { ...own, by, alone: "on" };
  const item = plan.items[0]!;
  const { ended } = plan;
  const run: ImagingRun = {
    id: `alone ${ended?.at ?? ""}`,
    state: "slewing",
    target: targetOf(item, f),
    started_at: ended?.at ?? f.now,
    elapsed_s: 0,
    settings: { subs: item.subs ?? null, duration_s: item.duration_s ?? LONGEST_S, keep_subs: item.keep_subs },
    message: "",
    ...own,
    by,
    subs: { stacked: 0, dropped: {} },
    alone: "on",
  };
  if (ended != null) {
    const { saved_runs = [], cut_runs = [], stacked_subs } = item;
    // Some of those that a restart has cut short are in no picture, and nobody says how many.
    const stacked = cut_runs.length > 0 ? (own?.subs.stacked ?? 0) : stacked_subs;
    return {
      ...run,
      state: "ended",
      alone: "over",
      subs: { stacked, dropped: own?.subs.dropped ?? {} },
      ended: {
        at: ended.at,
        message: ended.message,
        track_on: false,
        ...own?.ended,
        reason: reason(plan, own),
        // Those that a restart has cut short are on the disk as well.
        saved: saved_runs.length + cut_runs.length > 0,
      },
    };
  }
  // Asked for a moment ago it is about to go there, as a photograph does at once.
  const first =
    plan.state === "running" && own == null && !(item.runs > 0) && !restarted(plan, f.now) && !triesAgain(plan);
  // Its end is where the console sees it now. What has gone by without a photo is not taken off its time.
  return first ? run : { ...run, state: "tracking", limit_at: plan.expected[0]?.end, alone: "between" };
}

/**
 * The console's answers about the camera and about its list, as the rest of the page is to have them. A list of one is
 * no list there: it is in `alone`, and the photograph has the shape of any other, also while the console is between two
 * of them or puts the telescope away.
 */
export function asOne(
  f: Pick<Facts, "imaging" | "session" | "now">,
  plan: PlanView | null | undefined,
): Pick<Facts, "imaging" | "plan" | "alone"> {
  const last = f.imaging != null ? ownRun(f.imaging) : undefined;
  // Without what was made of it the last time.
  const imaging = f.imaging?.run?.alone != null ? { ...f.imaging, run: last, ran: undefined } : f.imaging;
  if (!single(plan)) return { imaging, plan, alone: null };
  if (past(plan, imaging ?? {}, f.now)) return { imaging, plan: null, alone: null };
  return { imaging: imaging && { ...imaging, run: shape(plan, last, f), ran: last }, plan: null, alone: plan };
}

// ---------------------------------------------------------------- what is said of it

/** There is something to show for it: a picture, or photos on the disk that a restart has kept out of one. */
const some = ({ items: [item] }: PlanView) => (item?.saved_runs?.length ?? 0) + (item?.cut_runs?.length ?? 0) > 0;

/** What that is. After a cloud it begins another picture, and the one before is saved. */
function had({ items }: PlanView): string {
  const { saved_runs = [], cut_runs = [], stacked_subs } = items[0]!;
  const n = saved_runs.length;
  if (cut_runs.length > 0)
    return n > 0
      ? `${count(n, "picture")} saved, more photos on the disk.`
      : "Its photos are on the disk, not stacked.";
  return n > 0
    ? `${count(stacked_subs, "photo")} stacked and saved${n > 1 ? `, in ${n} pictures` : ""}.`
    : "Nothing was saved.";
}

/** The console would not begin the next photograph, and tries that again every minute for a while. */
export const triesAgain = ({ message }: PlanView) => /run was refused: .+; it is tried again/.test(message);

/** What was in the way where the console would not photograph it, out of the message that it puts that in. */
export function inTheWay(message: string): string | undefined {
  const why = /run was refused: (.+?)(?:\.* The imaging plan ended|; it is tried again)/.exec(message)?.[1];
  if (why == null) return undefined;
  if (/region of interest|could not put the imaging camera's settings back/.test(why))
    return "Only a part of the sensor is in use. Change that under Camera.";
  if (/held by|exposure|focus aid/.test(why)) return "The camera was busy with something else.";
  if (/camera|scope node/.test(why)) return LOOK_AT.camera_failed;
  if (/is below the/.test(why)) return "It was too low.";
  if (/already (moving|running)/.test(why)) return "The telescope was still moving.";
  return /mount/.test(why) ? LOOK_AT.link_lost : "Check the camera and the mount.";
}

/** A photograph that ended like this has had its time. */
const HAD_ITS_TIME = new Set(["duration_limit", "count_limit", "too_low"]);
/** After one that ended like this the console does not go on. It says so of its list only a moment later. */
const FOR_GOOD = new Set(["stopped", "pushed_away", "target_changed"]);

/** What is said while nothing is photographed, although it is not over. */
export function whileAlone(f: Facts, run: ImagingRun): View | null {
  const { alone: plan } = f;
  if (plan == null || run.alone !== "between") return null;
  const name = runName(f, run);
  const why = run.ended?.reason ?? "";
  if (plan.state === "resting" && moving(f)) {
    const got = some(plan) ? `${capital(name)}: ${had(plan)}` : `Nothing of ${name} was saved.`;
    return { title: "Putting the telescope away", line: inTheWay(plan.message) ?? got, tone: "busy", more: [] };
  }
  const more: Act[] = [{ deed: "run.end", label: "End it" }];
  const at = plan.next != null ? clock(plan.next.at) : null;
  const again = at != null && `It tries again at ${at}.`;
  if (triesAgain(plan))
    return {
      title: `Can't ${plan.items[0]!.runs > 0 ? "go on with" : "start"} ${name} yet`,
      line: join(inTheWay(plan.message), again),
      tone: "warn",
      more,
    };
  if (plan.state === "paused")
    return {
      title: "Nothing saved, twice in a row",
      line: join(LOOK_AT[why] ?? "Check for cloud or dew.", again),
      tone: "warn",
      more,
    };
  if (plan.state === "waiting")
    return {
      title: `Waiting for ${name}`,
      line: at != null ? `It starts at ${at}, once it's high enough.` : undefined,
      tone: "busy",
      more,
    };
  // The console comes to that in a moment, and until then nothing can be asked of it.
  if (plan.state === "resting" || HAD_ITS_TIME.has(why) || FOR_GOOD.has(why))
    return { title: HAD_ITS_TIME.has(why) ? `${capital(name)} is done` : `Ending ${name}`, tone: "busy", more: [] };
  if (restarted(plan, f.now))
    return {
      title: `Going back to ${name}`,
      line: "The telescope's computer restarted. This takes about a minute.",
      tone: "busy",
      more,
    };
  const line = run.ended?.saved ? "What it has is saved. It begins another picture." : undefined;
  return { title: `Going on with ${name}`, line, tone: "busy", more };
}

/** While it photographs: what is in a picture of its own from before a cloud. */
export function savedBefore({ alone, imaging }: Facts): string | undefined {
  // Ended a moment ago, the one that is still on here is among them.
  const n = alone?.items[0]?.saved_runs?.filter((id) => id !== imaging?.run?.id).length ?? 0;
  return n > 0 ? `${n > 1 ? `${n} earlier pictures are` : "An earlier picture is"} saved too.` : undefined;
}

/** How it ended, where a photograph has other words for that or none. */
export function aloneEnd(f: Facts, run: ImagingRun): Pick<View, "title" | "line" | "tone"> | null {
  const { alone: plan } = f;
  if (plan?.ended == null || run.alone !== "over") return null;
  const name = capital(runName(f, run));
  const { saved_runs = [], cut_runs = [], runs } = plan.items[0]!;
  const kept = had(plan);
  // Of one picture a photograph has words enough.
  const several = saved_runs.length > 1 || cut_runs.length > 0;
  switch (run.ended?.reason) {
    case "stopped":
      return several ? { title: `You ended ${runName(f, run)}`, line: kept, tone: "plain" } : null;
    case "observer":
      return { title: `${name} was ended`, line: `That was done from somewhere else. ${kept}`, tone: "plain" };
    case "failing": {
      const before = cut_runs.length > 0 ? "Some photos" : count(run.subs.stacked, "photo");
      const line = some(plan)
        ? `${before} saved, then none for an hour and a half.`
        : "Nothing could be saved for an hour and a half.";
      return { title: `${name} was given up`, line, tone: "warn" };
    }
    case "refused": {
      const title = `${name} couldn't ${runs > 0 ? "go on" : "start"}`;
      return { title, line: join(inTheWay(plan.ended.message), some(plan) && kept), tone: "warn" };
    }
    case "interrupted":
      return {
        title: `${name} was cut short`,
        line: "The telescope's computer went down and was not back before sunrise.",
        tone: "warn",
      };
    case "night_end":
      return {
        title: `No picture of ${name}`,
        line: join("It went on trying until dawn.", some(plan) && kept),
        tone: "warn",
      };
    case "duration_limit":
      return several ? { title: `${name} is done`, line: kept, tone: "good" } : null;
  }
  return null;
}

/** Where it has left the telescope, as far as that is another place than any photograph leaves it at. */
export function leftAt(f: Facts): { line?: string; failed: boolean } {
  const { alone: plan } = f;
  if (plan?.ended == null) return { failed: false };
  const { rested, reason } = plan.ended;
  const off = warm(f);
  // Where something else has to be said there is only room for the first half of it.
  const cooler = off && (reason === "done" || reason === "night_end");
  if (rested) return { line: `It has put itself away${cooler ? " and the cooler is off" : ""}.`, failed: false };
  const failed = strayed(plan);
  if (holding(f) && failed == null) return { failed: false };
  return {
    line: join(failed ?? (off && "The cooler is off."), cap(plan.night?.sunrise, f.now)),
    failed: failed != null,
  };
}
