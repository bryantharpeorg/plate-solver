// The imaging plan's night ahead and its start (079 US2): the console's expected runs, what falls
// short, what the disk holds, the rest choice, Start imaging plan and, for an ended plan, Carry on
// (095) and Plan this list again. The page runs no rule: every time, share and size is the console's.
import { useState } from "react";
import { getSetup, postImagingPlanStart, putImagingPlan, type PlanMosaic, type PlanView } from "../api";
import { panelCount, panelsOf, rows, rowRequest, span, At } from "../planWords";
import { RestChoice } from "./RestChoice";
import { stepNames } from "./StartPage";

const UNTIL = { share: "until its share is done", set: "until it sets", dawn: "until dawn" } as const;
// The setup steps an imaging run asks about before it starts (FR-014), in the checklist's order.
const ASKED = ["imaging_focus", "line_up", "darks_flats"];
const CARRY_WORDS =
  "Carry on keeps what is stacked. Planning the list again, or changing it, starts the count again; saved stacks stay.";

function gigabytes(bytes: number): string {
  return (bytes / 1e9).toFixed(1);
}

/** How many of a mosaic's panels are kept, and how many of those the night leaves unfinished. */
function panelsLeft(plan: PlanView, mosaic: PlanMosaic): { kept: number; left: number } {
  const kept = panelsOf(plan, mosaic).flatMap((panel) => (panel ? [panel.item] : []));
  return { kept: kept.length, left: kept.filter((item) => item.short).length };
}

/** The expected runs as the list gives them: a target's own, and one for all of a mosaic's. */
function nightLines(plan: PlanView): { start: number; end: number; words: string }[] {
  const lines: { start: number; end: number; words: string }[] = [];
  const sums = new Map<PlanMosaic, (typeof lines)[number]>();
  for (const run of plan.expected) {
    const item = plan.items[run.item];
    const mosaic = item?.panel && plan.mosaics?.[item.panel.mosaic];
    if (!mosaic) {
      lines.push({ start: run.start, end: run.end, words: `${item?.name} · ${UNTIL[run.until]}` });
      continue;
    }
    // The runs come in time's order, so the latest one ends the mosaic's line.
    const sum = sums.get(mosaic);
    if (sum) sum.end = run.end;
    else {
      const { kept, left } = panelsLeft(plan, mosaic);
      const words = `${mosaic.name} mosaic · ${kept - left} of ${panelCount(kept)}`;
      const line = { start: run.start, end: run.end, words };
      sums.set(mosaic, line);
      lines.push(line);
    }
  }
  return lines;
}

/** What the night leaves short, in the list's order: a sentence a target, one for a whole mosaic. */
function shortWords(plan: PlanView): string[] {
  return rows(plan).flatMap((row) => {
    if ("mosaic" in row) {
      const { left } = panelsLeft(plan, row.mosaic);
      if (left === 0) return [];
      return [`${row.mosaic.name} mosaic: ${panelCount(left)} ${left === 1 ? "is" : "are"} left for another night.`];
    }
    const { item } = row;
    if (!item.short) return [];
    return [
      item.expected_s === 0
        ? `${item.name} gets no run tonight.`
        : `${item.name} falls short: about ${span(item.expected_s)} of stacking expected.`,
    ];
  });
}

function Night({ plan }: { plan: PlanView }) {
  const night = plan.night!;
  const short = shortWords(plan);
  const { need_bytes: need, free_bytes: free } = plan.disk;
  return (
    <>
      <ol aria-label="The night ahead" className="space-y-1">
        {nightLines(plan).map((line, index) => (
          <li key={index} className="break-words">
            <At t={line.start} />–<At t={line.end} /> {line.words}
          </li>
        ))}
      </ol>
      <p>
        Astronomical dawn at <At t={night.end} />; sunrise at <At t={night.sunrise} />.
      </p>
      {short.length === 0 && <p>Every target gets its share.</p>}
      {short.map((words, index) => (
        <p key={index}>{words}</p>
      ))}
      {need != null && need > 0 && (
        <p role={free != null && need > free ? "alert" : "status"}>
          {free == null
            ? `The night needs about ${gigabytes(need)} GB; free space is unknown.`
            : need > free
              ? `The night needs about ${gigabytes(need)} GB, but only ${gigabytes(free)} GB is free.`
              : `The night needs about ${gigabytes(need)} GB; ${gigabytes(free)} GB is free.`}
        </p>
      )}
    </>
  );
}

export function PlanNight({ plan, show }: { plan: PlanView; show: (plan: PlanView | null) => void }) {
  const [pending, setPending] = useState(false);
  const [restPending, setRestPending] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [notDone, setNotDone] = useState<string[] | null>(null);

  const send = async (call: () => Promise<PlanView | null>) => {
    setRefusal(null);
    setNotDone(null);
    setPending(true);
    try {
      show(await call());
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : "The imaging plan could not be started.");
    } finally {
      setPending(false);
    }
  };

  const ended = plan.state === "ended";
  // An ended plan is carried on; a ready one is started.
  const begin = () => postImagingPlanStart(ended);

  // One question about the setup steps still not done (FR-014); no answer, or no kind, asks nothing.
  const start = async () => {
    setRefusal(null);
    setNotDone(null);
    setPending(true);
    const setup = await getSetup();
    const names = setup?.kind
      ? setup.steps.filter((step) => ASKED.includes(step.id) && step.state === "not_done").map((step) => step.id)
      : [];
    setPending(false);
    if (names.length > 0) setNotDone(names.map((id) => stepNames[id] ?? id));
    else await send(begin);
  };

  const asked = notDone && (
    <div role="group" aria-label="Not done on Start" className="space-y-3">
      <p>{`Not done on Start: ${notDone.join(", ")}. Start the imaging plan anyway? Its runs will not ask again.`}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="button button-primary" disabled={pending} onClick={() => void send(begin)}>
          Start anyway
        </button>
        <button type="button" className="button" onClick={() => setNotDone(null)}>
          Not now
        </button>
      </div>
    </div>
  );

  if (ended) {
    const unfinished = plan.items.some((item) => !item.done);
    return (
      <>
        <div className="flex flex-wrap gap-3">
          {unfinished && (
            <button type="button" className="button button-primary" disabled={pending} onClick={() => void start()}>
              Carry on
            </button>
          )}
          <button
            type="button"
            className={unfinished ? "button" : "button button-primary"}
            disabled={pending}
            onClick={() => void send(() => putImagingPlan(rows(plan).map(rowRequest)))}
          >
            Plan this list again
          </button>
        </div>
        {unfinished && <p className="quiet">{CARRY_WORDS}</p>}
        {asked}
        {refusal && <p role="alert">{refusal}</p>}
      </>
    );
  }
  if (plan.state !== "ready") return null;
  return (
    <>
      {plan.night ? <Night plan={plan} /> : <p role="alert">{plan.message}</p>}
      <RestChoice plan={plan} show={show} disabled={pending} onPending={setRestPending} />
      <div>
        <button
          type="button"
          className="button button-primary"
          disabled={pending || restPending}
          onClick={() => void start()}
        >
          Start imaging plan
        </button>
      </div>
      {asked}
      {refusal && <p role="alert">{refusal}</p>}
    </>
  );
}
