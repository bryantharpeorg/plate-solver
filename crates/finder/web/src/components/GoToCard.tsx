import { useEffect, useRef, useState } from "react";
import { postMotion, type GoToProgress, type ObservingSession } from "../api";
import { GoToControl, gotoRunning } from "./GoToControl";

/** One error the page read while Observe's GoTo corrected (FR-021). */
export interface GoToCorrection {
  correction: number;
  error: number;
}

/** The landed progress words: 014's phases, 067's error and reason. */
export function progressText(goto: GoToProgress): string {
  const correction = goto.correction > 0 ? `Correction ${goto.correction} · ` : "";
  const error = goto.error_arcsec === null ? "" : ` · ${goto.error_arcsec.toFixed(1)}″`;
  const phase = {
    slewing: "Slewing…",
    solving: "Solving…",
    correcting: "Planning correction…",
    done: "On target",
    failed: "GoTo failed",
    halted: "Halted",
  }[goto.state];
  return `${correction}${phase}${error}${goto.reason ? ` · ${goto.reason}` : ""}`;
}

/**
 * Observe's GoTo (FR-020): a progress that names a target and either runs or is
 * the session target's own. A second sync names none; a finished GoTo for
 * another target is not this target's.
 */
export function observeGoTo(session: ObservingSession): GoToProgress | null {
  const goTo = session.goto;
  if (!goTo?.target_id) return null;
  return gotoRunning(goTo) || goTo.target_id === session.target?.id ? goTo : null;
}

/**
 * FR-021's list, fed only by Observe's GoTo. A start (slewing with correction 0)
 * begins it; a change of target empties it and keeps it empty until the next
 * such start; an error read adds only when it differs from the one kept before.
 */
export function useCorrections(session: ObservingSession): GoToCorrection[] {
  const [items, setItems] = useState<GoToCorrection[]>([]);
  const seenTarget = useRef(false);
  const target = useRef<string | undefined>(undefined);
  const startSeen = useRef(false);
  const collecting = useRef(false);
  const goTo = observeGoTo(session);
  const targetId = session.target?.id;
  useEffect(() => {
    let next = items;
    let changed = false;
    if (!seenTarget.current) {
      seenTarget.current = true;
      target.current = targetId;
    } else if (target.current !== targetId) {
      target.current = targetId;
      collecting.current = false;
      if (items.length > 0) {
        next = [];
        changed = true;
      }
    }
    if (goTo) {
      const starting = goTo.state === "slewing" && goTo.correction === 0;
      if (starting && !startSeen.current) {
        startSeen.current = true;
        collecting.current = true;
        if (next.length > 0) {
          next = [];
          changed = true;
        }
      } else if (!starting) {
        startSeen.current = false;
      }
      const error = goTo.error_arcsec;
      if (collecting.current && error !== null && next[next.length - 1]?.error !== error) {
        next = [...next, { correction: goTo.correction, error }];
        changed = true;
      }
    } else {
      startSeen.current = false;
      collecting.current = false;
    }
    if (changed) setItems(next);
  }, [goTo, targetId, items]);
  return items;
}

/** FR-021's list: the first as arrived, each later with the correction read with it. */
export function GoToCorrections({ items }: { items: GoToCorrection[] }) {
  if (items.length === 0) return null;
  return (
    <ul aria-label="GoTo corrections" className="space-y-1">
      {items.map((item, index) => (
        <li key={index}>
          {index === 0
            ? `Arrived ${Math.round(item.error)}″ off`
            : `Correction ${item.correction} · ${Math.round(item.error)}″ off`}
        </li>
      ))}
    </ul>
  );
}

/**
 * The live GoTo (FR-020, FR-034). The caller decides whether session.goto is
 * Observe's; the card shows the progress, the count down, the steps, the counted
 * pointing and the destination while it runs, and GoTo again once it stopped.
 */
export function GoToCard({
  session,
  onChange,
  corrections,
}: {
  session: ObservingSession;
  onChange?: () => void;
  corrections?: GoToCorrection[];
}) {
  const goTo = session.goto;
  if (!goTo) return null;
  const running = gotoRunning(goTo);
  const step = { slewing: 0, solving: 1, correcting: 2, done: 3, failed: -1, halted: -1 }[goTo.state];
  const destination = goTo.destination;
  const counted = session.mount?.counted;
  const cancel = async () => {
    await postMotion("/api/stop");
    onChange?.();
  };
  return (
    <section aria-label="GoTo" className="space-y-2 border-y border-ink py-3 text-ink">
      <p role="status">{progressText(goTo)}</p>
      {running && destination?.to_go_deg !== undefined && <p>{destination.to_go_deg.toFixed(1)}° to go</p>}
      {running && (
        <ul aria-label="GoTo steps" className="flex flex-wrap gap-x-4">
          {["Slew", "Solve", "Correct", "On target"].map((label, index) => (
            <li key={label} aria-current={index === step ? "step" : undefined}>
              {label}
            </li>
          ))}
        </ul>
      )}
      {running && counted && (
        <p>
          Counted pointing: alt {counted.alt_deg.toFixed(1)}° · az {counted.az_deg.toFixed(1)}°
        </p>
      )}
      {running && destination && (
        <p>
          Going to alt {destination.alt_deg.toFixed(1)}° · az {destination.az_deg.toFixed(1)}°
        </p>
      )}
      {corrections && corrections.length > 0 && <GoToCorrections items={corrections} />}
      {running ? (
        <button type="button" className="button" onClick={() => void cancel()}>
          Cancel GoTo
        </button>
      ) : (
        <GoToControl session={session} onChange={onChange} label="GoTo again" />
      )}
    </section>
  );
}
