import { useCallback, useState } from "react";
import { getSetup, type SetupView } from "./api";
import { usePolling } from "./usePolling";

export function useSetup() {
  const [setup, show] = useState<SetupView | null>(null);
  const refresh = useCallback(async () => {
    const view = await getSetup();
    if (view !== null) show(view);
  }, []);
  usePolling(refresh, 5000);
  return { setup, show, refresh };
}
