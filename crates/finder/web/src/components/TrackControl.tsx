import { useEffect, useState } from "react";
import { postTrack, type ObservingSession, type SessionTrack } from "../api";

// FR-014's `<why>` for Track's endings, with 015's words for `stopped`.
const END_REASON: Record<string, string> = {
  stopped: "stopped by the observer",
  link_lost: "the scope link was lost",
  "halted by a lost link": "the scope link was lost",
  mount_error: "the mount stopped answering",
  sun_up: "the Sun is up",
  "halted by the Sun guard": "the Sun is up",
  too_low: "the target is too low",
};

/** The ending's `<why>`; a `mount_error` carries the mount's own words beside it. */
function endWhy(track: SessionTrack): string {
  const reason = track.ended_reason ?? "";
  const why = END_REASON[reason] ?? reason;
  return reason === "mount_error" && track.ended_detail ? `${why} (${track.ended_detail})` : why;
}

/**
 * Whether Track offers Recenter: a push by hand it is holding, and the session's
 * target is the one Track holds. Nudge stands down while this is true (FR-016).
 */
export function recenterOffered(session: ObservingSession): boolean {
  const target = session.track?.target ?? session.target;
  return (
    session.track?.push !== undefined && session.target != null && target != null && session.target.id === target.id
  );
}

export function TrackControl({
  session,
  onChange,
  readout = true,
}: {
  session: ObservingSession;
  onChange?: () => void;
  readout?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { track } = session;
  useEffect(() => setError(null), [session.target?.id, track?.state, track?.ended_reason]);
  const on = track?.wanted === true && track.state !== "off";
  const target = track?.target ?? session.target;
  const why = track?.ended_reason !== undefined ? endWhy(track) : undefined;
  const restarting = track?.state === "restarting" && why !== undefined;
  const ended = !on && why !== undefined ? `Tracking ended: ${why}.` : undefined;
  const line = restarting ? `Track restarting after ${why}` : ended;
  if (!session.mount?.connected) {
    // 015 FR-017's switch needs a mount; an ending's words do not.
    if (line === undefined) return null;
    return (
      <section aria-label="Track" className="space-y-2">
        <p role="status">{line}</p>
      </section>
    );
  }
  const change = async (next: boolean) => {
    setPending(true);
    setError(null);
    try {
      await postTrack(next);
      onChange?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Track could not be changed. Try again.");
    } finally {
      setPending(false);
    }
  };
  // The push by hand is Track's own news, so the Recenter button appears only
  // while the session's target is the tracked one.
  const recenter = recenterOffered(session);
  return (
    <section aria-label="Track" className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          Track
          <button
            type="button"
            role="switch"
            aria-label="Track"
            aria-checked={on}
            className="switch"
            disabled={pending}
            onClick={() => void change(!on)}
          />
        </label>
        {recenter && (
          <button type="button" className="button" disabled={pending} onClick={() => void change(true)}>
            Recenter <span className="italic">{target?.messier ?? target?.id}</span>
          </button>
        )}
        {on && (
          <p role="status">
            {restarting ? (
              `Track restarting after ${why}`
            ) : (
              <>
                {track?.state === "armed"
                  ? "Track armed · Waiting for GoTo"
                  : track?.state === "keyhole_wait"
                    ? "Waiting at the keyhole"
                    : "Tracking"}{" "}
                {track?.here ? (
                  <span>
                    {track.here.ra_text} {track.here.dec_text} · {track.here.constellation.name}
                  </span>
                ) : (
                  <span className="italic">{target?.messier ?? target?.id}</span>
                )}
              </>
            )}
          </p>
        )}
      </div>
      {readout && <TrackReadout session={session} />}
      {ended !== undefined && <p role="status">{ended}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

export function TrackReadout({ session }: { session: ObservingSession }) {
  const { track } = session;
  const on = track?.wanted === true && track.state !== "off";
  const readout = on ? track?.readout : undefined;
  const exposure = session.imaging_camera ? readout?.longest_exposure_s : undefined;
  if (!session.mount?.connected || !readout) return null;
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      <div>
        <dt className="text-ink-2">Tracking error (RMS, last minute)</dt>
        <dd>{Math.round(readout.rms_arcsec)}″</dd>
      </div>
      {readout.distance_arcsec !== undefined && (
        <div>
          <dt className="text-ink-2">Distance (last minute)</dt>
          <dd>{readout.distance_arcsec.toFixed(1)}″</dd>
        </div>
      )}
      {readout.scatter_arcsec !== undefined && (
        <div>
          <dt className="text-ink-2">Scatter (last minute)</dt>
          <dd>{readout.scatter_arcsec.toFixed(1)}″</dd>
        </div>
      )}
      <div>
        <dt className="text-ink-2">Field rotation</dt>
        <dd>{readout.field_rotation_deg_per_min.toFixed(2)}°/min</dd>
      </div>
      {exposure !== undefined && (
        <div>
          <dt className="text-ink-2">Longest exposure (1 px smear)</dt>
          <dd>{exposure === "no limit" ? exposure : `${exposure.toFixed(1)} s`}</dd>
        </div>
      )}
    </dl>
  );
}
