// The console's imaging plan (079): read every second while it runs, every 5 s otherwise.
import { useCallback, useRef, useState } from "react";
import { getImagingPlan, planActive, type PlanView } from "./api";
import { usePolling } from "./usePolling";

export function useImagingPlan(): {
  /** False until the first answer, and after an answer that says the console serves no plan. */
  served: boolean;
  plan: PlanView | null;
  /** A write's answer: shown at once, and any read still out is dropped. */
  show: (plan: PlanView | null) => void;
  refresh: () => Promise<void>;
} {
  const [answer, setAnswer] = useState<{ served: boolean; plan: PlanView | null }>({ served: false, plan: null });
  // Counts the writes shown; a read that began before the last one answers a stale list.
  const shown = useRef(0);
  const show = useCallback((plan: PlanView | null) => {
    shown.current += 1;
    setAnswer({ served: true, plan });
  }, []);
  const refresh = useCallback(async () => {
    const began = shown.current;
    let view: PlanView | null | undefined;
    try {
      view = await getImagingPlan();
    } catch {
      // A failed read changes nothing the page shows, as the imaging view's reader does.
      return;
    }
    if (began !== shown.current) return;
    setAnswer({ served: view !== undefined, plan: view ?? null });
  }, []);
  usePolling(refresh, planActive(answer.plan) ? 1000 : 5000);
  return { ...answer, show, refresh };
}
