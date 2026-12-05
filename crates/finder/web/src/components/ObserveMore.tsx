import { useId, useState } from "react";
import type { ObjectMark, ObservingSession, SolveReport } from "../api";
import { ChartHeader } from "./ChartHeader";
import { FieldList } from "./FieldList";
import { LivePreview } from "./LivePreview";
import { TrackReadout } from "./TrackControl";
import { TurnTilt } from "./TurnTilt";

export function ObserveMore({
  report,
  label,
  sigma,
  stale,
  previewSeq,
  rotation,
  reference,
  onSelect,
  session,
}: {
  report: SolveReport | null;
  label: string;
  sigma: number;
  stale: boolean;
  previewSeq: number | null;
  rotation: number;
  reference: ObjectMark | null;
  onSelect: (id: string) => void;
  session: ObservingSession;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="space-y-4 lg:col-start-1 lg:row-start-5">
      <button type="button" className="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        More
      </button>
      {open && (
        <section id={id} aria-label="More" className="space-y-4">
          {report && <ChartHeader report={report} label={label} sigma={sigma} stale={stale} level={2} />}
          <TurnTilt session={session} stale={stale} />
          <TrackReadout session={session} />
          {report?.pointing && <FieldList report={report} live selected={reference?.id ?? null} onSelect={onSelect} />}
          <LivePreview seq={previewSeq} width={report?.width} height={report?.height} rotation={rotation} />
        </section>
      )}
    </div>
  );
}
