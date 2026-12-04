import { useCallback, useRef, useState } from "react";
import type { StatusView } from "./api";
import { usePolling } from "./usePolling";

export function useStatus(): { status: StatusView | null; readAt: number | null } {
  const [view, show] = useState<{ status: StatusView | null; readAt: number | null }>({ status: null, readAt: null });
  const roundTrip = useRef<number | null>(null);
  const read = useCallback(async () => {
    try {
      const query = `${roundTrip.current === null ? "" : `round_trip_ms=${roundTrip.current}&`}device_time=${(Date.now() / 1000).toFixed(3)}`;
      const started = performance.now();
      const response = await fetch(`/api/status?${query}`);
      if (response.status !== 200) return;
      const body = (await response.json()) as { status?: Partial<StatusView> } | null;
      const status = body?.status;
      if (status === null || typeof status !== "object" || Array.isArray(status) || !Array.isArray(status.groups))
        return;
      roundTrip.current = Math.round(performance.now() - started);
      show({ status: status as StatusView, readAt: Date.now() });
    } catch {
      // FR-002: failed reads leave the last good view and its timing in place.
    }
  }, []);
  usePolling(read, 5000);
  return view;
}
