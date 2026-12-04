import { useEffect } from "react";

// Shared visible-only cadence for the checklist and status readers.
export function usePolling(read: () => void | Promise<void>, ms: number) {
  useEffect(() => {
    void read();
    const visible = () => {
      if (document.visibilityState === "visible") void read();
    };
    const timer = setInterval(visible, ms);
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [read, ms]);
}
