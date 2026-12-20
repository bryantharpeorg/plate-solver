// The imaging plan's rest choice (079 FR-022), drawn once: US2 places it before the start, US3 before the stop.
import { useState } from "react";
import { putImagingPlanRestAtEnd, type PlanView } from "../api";

export function RestChoice({
  plan,
  show,
  disabled,
  onPending,
}: {
  plan: PlanView;
  show: (plan: PlanView | null) => void;
  disabled?: boolean;
  onPending?: (pending: boolean) => void;
}) {
  const [pending, setPending] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);

  const press = async () => {
    setRefusal(null);
    setPending(true);
    onPending?.(true);
    try {
      show(await putImagingPlanRestAtEnd(!plan.rest_at_end));
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : "The rest choice could not be saved.");
    } finally {
      setPending(false);
      onPending?.(false);
    }
  };

  return (
    <>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          checked={plan.rest_at_end}
          disabled={pending || disabled}
          onChange={() => void press()}
          className="appearance-none size-5 border border-ink checked:bg-ink"
        />
        Rest the telescope when the plan ends
      </label>
      {!plan.rest_at_end && (
        <p className="quiet">
          {"At the plan's end the telescope stays where it points, with Track off: cap the tube before sunrise."}
        </p>
      )}
      {refusal && <p role="alert">{refusal}</p>}
    </>
  );
}
