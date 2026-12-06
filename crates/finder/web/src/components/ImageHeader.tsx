import type { ImagingView, ObservingSession } from "../api";
import { TrackControl } from "./TrackControl";

/** FR-006's region name and level-2 heading: the run's target while a run is held,
 * else the session's target, else no target. */
function targetWords(view: ImagingView | null, session?: ObservingSession) {
  const run = view?.run;
  if (run) return { region: `Target ${run.target.name}`, heading: `${run.target.name} · imaging run` };
  const target = session?.target;
  if (target) {
    const name = target.messier ?? target.id;
    const common = target.common_names[0];
    return { region: `Target ${name}`, heading: common ? `${name} · ${common}` : name };
  }
  const track = session?.track;
  const here = track?.wanted === true && track.state !== "off" ? track.here : undefined;
  return { region: "No target", heading: here ? `No target · pointing at ${here.constellation.name}` : "No target" };
}

export function ImageHeader({
  view,
  session,
  onChange,
  onBack,
}: {
  view: ImagingView | null;
  session?: ObservingSession;
  onChange?: () => void;
  onBack: () => void;
}) {
  const target = targetWords(view, session);
  return (
    <>
      <header className="border border-ink p-[3px]">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border border-ink px-4 py-3">
          <h1 className="chart-title text-[1.3rem]">Imaging</h1>
          <a
            href="/"
            className="link"
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              onBack();
            }}
          >
            Back to console
          </a>
        </div>
      </header>
      <section aria-label={target.region} className="space-y-3">
        <h2 className="section-title">{target.heading}</h2>
        {session && <TrackControl session={session} onChange={onChange} readout={false} />}
      </section>
    </>
  );
}
