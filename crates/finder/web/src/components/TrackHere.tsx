import { useState } from "react";
import { postTrack, type ObservingSession } from "../api";

export function TrackHere({ session, onChange }: { session: ObservingSession; onChange?: () => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const on = session.track?.wanted === true && session.track.state !== "off";
  if (!session.mount?.connected || on || session.target != null) return null;

  const trackHere = async () => {
    setPending(true);
    setError(null);
    try {
      await postTrack(true, true);
      onChange?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Track could not be changed. Try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-2">
      <button type="button" className="button" disabled={pending} onClick={() => void trackHere()}>
        Track here
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
