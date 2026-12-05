import { useEffect, useId, useState } from "react";
import { postMotion, type GoToProgress, type ObservingSession } from "../api";

export function gotoRunning(goto?: GoToProgress): boolean {
  return goto?.state === "slewing" || goto?.state === "solving" || goto?.state === "correcting";
}

export function GoToControl({
  session,
  onChange,
  label = "GoTo",
}: {
  session: ObservingSession;
  onChange?: () => void;
  /** The button's name; Observe names its target, Start's cards keep GoTo. */
  label?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reasonId = useId();
  useEffect(
    () => setError(null),
    [session.target?.id, session.goto_refusal, session.goto?.state, session.goto?.correction],
  );
  if (!session.mount) return null;
  const running = gotoRunning(session.goto);
  const refusal = session.goto_refusal ?? (!session.mount.connected ? "No mount is connected." : null);
  const start = async () => {
    setPending(true);
    setError(null);
    try {
      await postMotion("/api/goto");
      onChange?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "GoTo could not be started. Try again.");
    } finally {
      setPending(false);
    }
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button
          type="button"
          className="button button-primary"
          disabled={pending || running || refusal !== null}
          aria-describedby={refusal ? reasonId : undefined}
          onClick={() => void start()}
        >
          {label}
        </button>
      </div>
      {refusal && (
        <p id={reasonId} className="text-sm text-ink-2">
          {refusal}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
