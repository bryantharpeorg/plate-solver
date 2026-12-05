import type { LiveReport, ObservingSession, SolveReport } from "../api";
import { PageLink } from "./PageLink";
import { TrackControl } from "./TrackControl";

export function Pointing({
  report,
  live,
  stale,
  session,
  onChange,
  onNavigate,
}: {
  report: SolveReport | null;
  live: LiveReport | null;
  stale: boolean;
  session: ObservingSession;
  onChange: () => void;
  onNavigate: (path: string) => void;
}) {
  const pointing = report?.pointing;
  const age = live ? Math.max(0, Math.floor((session.time ?? live.time) - live.time)) : 0;
  const ageText =
    age < 60
      ? `${age} s`
      : age < 3600
        ? `${Math.floor(age / 60)} min`
        : `${Math.floor(age / 3600)} h ${Math.floor((age % 3600) / 60)} min`;
  const track = session.track;
  const holdingHere = !session.target && track?.here && track.wanted && track.state !== "off";
  return (
    <section aria-label="Pointing" className="space-y-2 text-ink lg:col-start-1 lg:row-start-1">
      {pointing ? (
        <>
          <p className="text-sm text-ink-2">Pointing at</p>
          <h1 className="chart-title">{pointing.constellation.name}</h1>
          <p className="text-ink-2">
            {pointing.ra_text} · {pointing.dec_text} · solved {ageText} ago
          </p>
          {stale && <p className="quiet">Pointing stale</p>}
        </>
      ) : live ? (
        <>
          <h1 className="chart-title">No match</h1>
          <p className="text-ink-2">{live.stars} stars in the last frame</p>
        </>
      ) : (
        <>
          <h1 className="chart-title text-[1.3rem]">Observe</h1>
          <p className="text-ink-2">Waiting for the finder camera's first live solve.</p>
          <PageLink href="/start" onNavigate={onNavigate}>
            Open Start
          </PageLink>
        </>
      )}
      {holdingHere && <TrackControl session={session} onChange={onChange} readout={false} />}
    </section>
  );
}

export function FieldLine({ report, stars }: { report: SolveReport | null; stars: number }) {
  if (!report?.pointing) return null;
  const ids = report.objects.map((object) => object.id);
  return (
    <p data-field>
      In the field: {ids.length > 0 ? `${ids.join(" · ")} · ` : ""}
      {stars} stars
    </p>
  );
}
