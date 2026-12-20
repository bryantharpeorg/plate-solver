// The running imaging plan (079 US3): its state line, the table Progress, Alerts and the stop.
import { useState, type ReactNode } from "react";
import { postImagingPlanStop, type PlanItem, type PlanView } from "../api";
import { At, shareWords, span } from "../planWords";
import { RestChoice } from "./RestChoice";

/** The state line (FR-015): its role, its text without times and its parts. */
function stateLine(plan: PlanView): { role: "status" | "alert"; text: string; body: ReactNode } | null {
  const name = (index: number | undefined) => (index === undefined ? undefined : plan.items[index]?.name);
  const first = plan.expected[0];
  if (plan.state === "running" && plan.current) {
    const head = `Imaging ${name(plan.current.item) ?? plan.current.target}, target ${plan.current.item + 1} of ${plan.items.length}.`;
    const until = first?.item === plan.current.item;
    return {
      role: "status",
      text: until ? `${head} Until .` : head,
      body: until ? (
        <>
          {`${head} Until `}
          <At t={first.end} />.
        </>
      ) : (
        head
      ),
    };
  }
  if (plan.state === "waiting" || plan.state === "running") {
    const next = name(first?.item);
    if (plan.next && next !== undefined) {
      return {
        role: "status",
        text: `Waiting: ${next} can start at .`,
        body: (
          <>
            {`Waiting: ${next} can start at `}
            <At t={plan.next.at} />.
          </>
        ),
      };
    }
    const text = "Waiting for the next target.";
    return { role: "status", text, body: text };
  }
  if (plan.state === "paused") {
    const text = plan.alerts.filter((alert) => alert.kind === "plan_paused").at(-1)?.message ?? plan.message;
    return { role: "alert", text, body: text };
  }
  if (plan.state === "resting") {
    const text = "The imaging plan is ending.";
    return { role: "status", text, body: text };
  }
  if (plan.state === "ended") {
    const text = plan.ended?.message ?? plan.message;
    return { role: plan.ended?.rested === false ? "alert" : "status", text, body: text };
  }
  return null;
}

function stackedWords(item: PlanItem): string {
  if (item.duration_s != null) return `${span(item.stacked_s)} of ${span(item.duration_s)}`;
  if (item.until_set != null) return span(item.stacked_s);
  return `${item.stacked_subs} of ${item.subs ?? 0}`;
}

function statusWords(item: PlanItem, current: boolean): string {
  const failed = item.failures === 1 ? "1 failed run" : `${item.failures} failed runs`;
  return [item.done && "done", current && "imaging now", item.failures > 0 && failed].filter(Boolean).join(" · ");
}

export function PlanProgress({ plan, show }: { plan: PlanView; show: (plan: PlanView | null) => void }) {
  // The rest choice's request and the stop's share one disabled state, so a stop never reads a change still out.
  const [choosing, setChoosing] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [asking, setAsking] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);

  const line = stateLine(plan);
  const alerts = plan.alerts.filter((alert) => !line?.text.includes(alert.message)).reverse();
  const controls = plan.state === "waiting" || plan.state === "running" || plan.state === "paused";
  const busy = choosing || stopping;

  const stop = async (rest: boolean) => {
    setAsking(false);
    setRefusal(null);
    setStopping(true);
    try {
      show(await postImagingPlanStop(rest));
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : "The imaging plan could not be stopped.");
    } finally {
      setStopping(false);
    }
  };

  return (
    <>
      {line && <p role={line.role}>{line.body}</p>}
      <table aria-label="Progress" className="w-full text-left text-sm">
        <thead>
          <tr className="text-ink-2">
            <th scope="col" className="py-2 pr-3 font-semibold">
              Target
            </th>
            <th scope="col" className="py-2 pr-3 font-semibold">
              Stacked
            </th>
            <th scope="col" className="py-2 font-semibold">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {plan.items.map((item, index) => {
            const current = plan.current?.item === index;
            return (
              <tr key={index} className="border-t border-ink" aria-current={current ? "true" : undefined}>
                <td
                  className={`border-l-4 py-2 pr-3 pl-2 break-words ${current ? "border-ink" : "border-transparent"}`}
                >
                  <div>{item.name}</div>
                  <div className="text-ink-2">{shareWords(item)}</div>
                </td>
                <td className="py-2 pr-3">{stackedWords(item)}</td>
                <td className={`py-2 ${current ? "font-semibold" : ""}`}>{statusWords(item, current)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {alerts.length > 0 && (
        <ol aria-label="Alerts" className="space-y-1 text-sm">
          {alerts.map((alert, index) => (
            <li key={index} className="break-words">
              <span className="font-semibold">
                <At t={alert.at} />
              </span>{" "}
              {alert.message}
            </li>
          ))}
        </ol>
      )}
      {controls && (
        <>
          <RestChoice
            plan={plan}
            show={show}
            disabled={stopping}
            onPending={(pending) => {
              setChoosing(pending);
              if (pending) setAsking(false);
            }}
          />
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => (plan.rest_at_end ? setAsking(true) : void stop(false))}
          >
            Stop imaging plan
          </button>
          {asking && plan.rest_at_end && (
            <div role="group" aria-label="Stop the imaging plan" className="space-y-3 border-y border-rule py-4">
              <p>
                {`Still rest the telescope? It moves due ${plan.rest.az_deg === 180 ? "south" : "north"} to ${plan.rest.alt_deg}° and the cooler turns off.`}
              </p>
              <div className="flex flex-wrap gap-3">
                <button type="button" className="button button-primary" disabled={busy} onClick={() => void stop(true)}>
                  Stop and rest the telescope
                </button>
                <button type="button" className="button" disabled={busy} onClick={() => void stop(false)}>
                  Stop and leave it where it is
                </button>
                <button type="button" className="button" onClick={() => setAsking(false)}>
                  Not now
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {refusal && <p role="alert">{refusal}</p>}
    </>
  );
}
