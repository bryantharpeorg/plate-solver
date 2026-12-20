// One block for the console's imaging plan (079): a closed row until a plan starts, then its region.
import { useLayoutEffect, useState } from "react";
import { planActive, putImagingPlan, type PlanView } from "../api";
import { keepsWords, requestItem, shareWords } from "../planWords";
import { ImageRow } from "./ImageRows";
import { PlanNight } from "./PlanNight";
import { PlanProgress } from "./PlanProgress";

function rowState(plan: PlanView | null): string {
  const count = plan?.items.length ?? 0;
  if (count === 0) return "no targets";
  return `${count === 1 ? "1 target" : `${count} targets`} · ready`;
}

export function ImagingPlanBlock({ plan, show }: { plan: PlanView | null; show: (plan: PlanView | null) => void }) {
  const active = planActive(plan);
  const ended = plan?.state === "ended";
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  // Kept in the block, so a list set again after an ending leaves the region open.
  useLayoutEffect(() => {
    if (active || ended) setOpen(true);
  }, [active, ended]);

  const remove = async (index: number) => {
    if (!plan) return;
    setRefusal(null);
    setPending(true);
    try {
      show(await putImagingPlan(plan.items.filter((_, place) => place !== index).map(requestItem)));
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : "The imaging plan could not be changed.");
    } finally {
      setPending(false);
    }
  };

  const bare = active || ended;
  const region = (
    <section aria-label="Imaging plan" className="space-y-3">
      {bare && <h2 className="section-title">Imaging plan</h2>}
      {plan && bare && <PlanProgress plan={plan} show={show} />}
      {plan && !active && plan.items.length > 0 && (
        <table aria-label="Targets" className="w-full text-left text-sm">
          <thead>
            <tr className="text-ink-2">
              <th scope="col" className="py-2 pr-3 font-semibold">
                Target
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                Share
              </th>
              <th scope="col" className="py-2 pr-3 font-semibold">
                Keeps
              </th>
              <td />
            </tr>
          </thead>
          <tbody>
            {plan.items.map((item, index) => (
              <tr key={index} className="border-t border-ink">
                <td className="py-1 pr-3 break-words">{item.name}</td>
                <td className="py-1 pr-3">{shareWords(item)}</td>
                <td className="py-1 pr-3">{keepsWords(item)}</td>
                <td className="py-1 text-right">
                  <button
                    type="button"
                    className="button"
                    aria-label={`Remove ${item.name}`}
                    disabled={pending}
                    onClick={() => void remove(index)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {refusal && <p role="alert">{refusal}</p>}
      {plan && (plan.state === "ready" || ended) && <PlanNight plan={plan} show={show} />}
    </section>
  );
  if (bare) return region;
  return (
    <ul aria-label="Imaging plan">
      <ImageRow name="Imaging plan" state={rowState(plan)} open={open} onToggle={() => setOpen(!open)}>
        {region}
      </ImageRow>
    </ul>
  );
}
