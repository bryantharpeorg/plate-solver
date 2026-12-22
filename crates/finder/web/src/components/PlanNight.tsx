// The imaging plan's night ahead and its start (079 US2): the console's expected runs, what falls
// short, what the disk holds, the rest choice, Start imaging plan and, for an ended plan, Plan this
// list again. The page runs no rule: every time, share and size is the console's.
import { useState } from "react";
import { getSetup, postImagingPlanStart, putImagingPlan, type PlanView } from "../api";
import { rows, rowRequest, span, At } from "../planWords";
import { RestChoice } from "./RestChoice";
import { stepNames } from "./StartPage";

const UNTIL = { share: "until its share is done", set: "until it sets", dawn: "until dawn" } as const;
// The setup steps an imaging run asks about before it starts (FR-014), in the checklist's order.
const ASKED = ["imaging_focus", "line_up", "darks_flats"];

function gigabytes(bytes: number): string {
  return (bytes / 1e9).toFixed(1);
}

function Night({ plan }: { plan: PlanView }) {
  const night = plan.night!;
  const short = plan.items.filter((item) => item.short);
  const { need_bytes: need, free_bytes: free } = plan.disk;
  return (
    <>
      <ol aria-label="The night ahead" className="space-y-1">
        {plan.expected.map((run, index) => (
          <li key={index} className="break-words">
            <At t={run.start} />–<At t={run.end} /> {plan.items[run.item]?.name} · {UNTIL[run.until]}
          </li>
        ))}
      </ol>
      <p>
        Astronomical dawn at <At t={night.end} />; sunrise at <At t={night.sunrise} />.
      </p>
      {short.length === 0 && <p>Every target gets its share.</p>}
      {short.map((item, index) => (
        <p key={index}>
          {item.expected_s === 0
            ? `${item.name} gets no run tonight.`
            : `${item.name} falls short: about ${span(item.expected_s)} of stacking expected.`}
        </p>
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
    else await send(postImagingPlanStart);
  };

  if (plan.state === "ended") {
    return (
      <>
        <button
          type="button"
          className="button button-primary"
          disabled={pending}
          onClick={() => void send(() => putImagingPlan(rows(plan).map(rowRequest)))}
        >
          Plan this list again
        </button>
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
      {notDone && (
        <div role="group" aria-label="Not done on Start" className="space-y-3">
          <p>{`Not done on Start: ${notDone.join(", ")}. Start the imaging plan anyway? Its runs will not ask again.`}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="button button-primary"
              disabled={pending}
              onClick={() => void send(postImagingPlanStart)}
            >
              Start anyway
            </button>
            <button type="button" className="button" onClick={() => setNotDone(null)}>
              Not now
            </button>
          </div>
        </div>
      )}
      {refusal && <p role="alert">{refusal}</p>}
    </>
  );
}
