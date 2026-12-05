import { useCallback, useState } from "react";
import { getActivity, type ActivityEntry } from "./api";
import { usePolling } from "./usePolling";

export function useActivity() {
  // Seen includes the first good list, then every entry shown or closed. Keeping
  // that high-water mark also prevents a delayed read from reviving an older entry.
  const [state, setState] = useState<{ seen: number | null; entry: ActivityEntry | null }>({ seen: null, entry: null });
  const read = useCallback(async () => {
    const activity = await getActivity();
    if (activity === null) return;
    setState((previous) => {
      let newest: ActivityEntry | null = null;
      let seen = previous.seen ?? -Infinity;
      for (const entry of activity) {
        if (entry?.seq > seen) {
          newest = entry;
          seen = entry.seq;
        }
      }
      if (previous.seen === null) return { seen, entry: null };
      return newest ? { seen, entry: newest } : previous;
    });
  }, []);
  usePolling(read, 5000);
  const close = useCallback(() => setState((previous) => ({ ...previous, entry: null })), []);
  return { entry: state.entry, close };
}
