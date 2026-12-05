// Guidance is the console's session answer. The page formats it, without sky maths.
import { useState } from "react";
import type { Guidance } from "../api";
import type { ObservingSession } from "../useSession";
import { TARGET_CLASS_LABEL } from "./TargetSheet";
import { GoToControl, gotoRunning } from "./GoToControl";
import { GoToCard, GoToCorrections, observeGoTo, progressText, useCorrections } from "./GoToCard";
import { recenterOffered, TrackControl } from "./TrackControl";
import { NudgeBlock } from "./NudgeBlock";
import { McpNote } from "./McpNote";

export function GuidanceBlock({
  session,
  onSetup,
  stale,
  onChange,
  onTarget,
}: {
  session: ObservingSession;
  onSetup?: () => void;
  stale?: boolean;
  onChange?: () => void;
  /** Opens the target sheet from `Next target` (US8). */
  onTarget?: () => void;
}) {
  const [nudgeOpen, setNudgeOpen] = useState(false);
  const goTo = observeGoTo(session);
  const corrections = useCorrections(session);
  const { target, guidance, pointing } = session;
  if (!target) return null;
  const name = target.messier ?? target.id;
  const goToRuns = goTo !== null && gotoRunning(goTo);
  const goToDone = goTo?.state === "done";
  // A frame solved on Tools is not a live pointing: it gives no directions.
  const counted = pointing?.source === "upload" ? null : pointing;
  const age = counted && session.time !== undefined ? Math.max(0, Math.floor(session.time - counted.time)) : null;
  const ageText =
    age === null
      ? null
      : age < 60
        ? `${age} s`
        : age < 3600
          ? `${Math.floor(age / 60)} min`
          : `${Math.floor(age / 3600)} h ${Math.floor((age % 3600) / 60)} min`;
  const isOnTarget =
    !stale &&
    guidance !== undefined &&
    !guidance.stale &&
    guidance.class === "pointable" &&
    counted != null &&
    guidance.turn_deg !== undefined &&
    guidance.tilt_deg !== undefined &&
    tenths(guidance.turn_deg) === 0 &&
    tenths(guidance.tilt_deg) === 0;
  const mountConnected = session.mount?.connected === true;
  const refusal = session.goto_refusal ?? (session.mount && !session.mount.connected ? "No mount is connected." : null);
  const goToEnabled = mountConnected && !gotoRunning(session.goto) && refusal === null;
  const track = session.track;
  const trackOn = track?.wanted === true && track.state !== "off";
  const trackTarget = track?.target ?? target;
  const trackHandsOver = mountConnected && trackOn && trackTarget.id !== target.id;
  const showNudge = mountConnected && !recenterOffered(session);
  return (
    <section aria-label={`Target ${name}`} className="space-y-2 border-y border-ink py-3 text-ink">
      <h1 className="section-title">
        {name}
        {target.common_names.length > 0 && ` · ${target.common_names[0]}`}
      </h1>
      <p className="text-sm text-ink-2">
        {target.kind}
        {guidance && ` · ${TARGET_CLASS_LABEL[guidance.class]}`}
      </p>
      {!goToRuns && (
        <>
<<<<<<< HEAD
          <p className="font-semibold">Pointing stale</p>
          {ageText && <p className="quiet">no solve for {ageText}</p>}
        </>
      ) : !guidance ? (
        <p className="quiet">Loading guidance…</p>
      ) : guidance.class === "no_site" ? (
        <p>
          A site is needed.{" "}
          <a
            href="/start"
            className="link"
            onClick={(e) => {
              if (!onSetup || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              onSetup();
            }}
          >
            Set your site
          </a>{" "}
          on Start.
        </p>
      ) : guidance.class === "sun_guard" ? (
        <>
          <p>{name} · inside the Sun guard</p>
          <p>The console will not point within 15° of the Sun.</p>
        </>
      ) : guidance.class === "below_horizon" || guidance.class === "too_low" ? (
        <>
          <p>
            {name} · {guidance.class === "below_horizon" ? "below the horizon" : "too low"}
          </p>
          {guidance.class === "too_low" && <p>under your {session.min_alt_deg ?? 15}°</p>}
          {guidance.never && <p>It never reaches {session.min_alt_deg ?? 15}° at this site.</p>}
          <EventTimes guidance={guidance} />
        </>
      ) : (
        <>
          {counted && guidance.turn_deg !== undefined && guidance.tilt_deg !== undefined ? (
            tenths(guidance.turn_deg) === 0 && tenths(guidance.tilt_deg) === 0 ? (
              <p>
                On target
                {guidance.separation_deg !== undefined ? ` · ${Math.round(guidance.separation_deg * 3600)}″` : ""}
              </p>
            ) : (
              <>
                <p className="text-2xl leading-tight font-semibold" data-push>
                  {push(guidance.turn_deg, "right", "left")} · {push(guidance.tilt_deg, "up", "down")}
                </p>
                {(guidance.separation_deg !== undefined || ageText) && (
                  <p className="quiet" {...(guidance.separation_deg !== undefined && { "data-away": true })}>
                    {guidance.separation_deg !== undefined ? `${tenths(guidance.separation_deg).toFixed(1)}° away` : ""}
                    {guidance.separation_deg !== undefined && ageText ? " · " : ""}
                    {ageText ? `pointing ${ageText} ago` : ""}
                  </p>
                )}
              </>
            )
          ) : (
            <p>Waiting for a live solve.</p>
          )}
        </>
      )}
      <TrackControl session={session} onChange={onChange} readout={false} />
=======
          {stale || guidance?.stale ? (
            <>
              <p className="font-semibold">Pointing stale</p>
              {ageText && <p className="quiet">no solve for {ageText}</p>}
            </>
          ) : !guidance ? (
            <p className="quiet">Loading guidance…</p>
          ) : guidance.class === "no_site" ? (
            <p>
              A site is needed.{" "}
              <a
                href="/start"
                className="link"
                onClick={(e) => {
                  if (!onSetup || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  onSetup();
                }}
              >
                Set your site
              </a>{" "}
              on Start.
            </p>
          ) : guidance.class === "sun_guard" ? (
            <>
              <p>{name} · inside the Sun guard</p>
              <p>The console will not point within 15° of the Sun.</p>
            </>
          ) : guidance.class === "below_horizon" || guidance.class === "too_low" ? (
            <>
              <p>
                {name} · {guidance.class === "below_horizon" ? "below the horizon" : "too low"}
              </p>
              {guidance.class === "too_low" && <p>under your {session.min_alt_deg ?? 15}°</p>}
              {guidance.never && <p>It never reaches {session.min_alt_deg ?? 15}° at this site.</p>}
              <EventTimes guidance={guidance} />
            </>
          ) : (
            <>
              {counted && guidance.turn_deg !== undefined && guidance.tilt_deg !== undefined ? (
                tenths(guidance.turn_deg) === 0 && tenths(guidance.tilt_deg) === 0 ? (
                  <p>
                    On target
                    {guidance.separation_deg !== undefined ? ` · ${Math.round(guidance.separation_deg * 3600)}″` : ""}
                  </p>
                ) : (
                  <>
                    <p className="text-2xl leading-tight font-semibold" data-push>
                      {push(guidance.turn_deg, "right", "left")} · {push(guidance.tilt_deg, "up", "down")}
                    </p>
                    {(guidance.separation_deg !== undefined || ageText) && (
                      <p className="quiet" {...(guidance.separation_deg !== undefined && { "data-away": true })}>
                        {guidance.separation_deg !== undefined
                          ? `${tenths(guidance.separation_deg).toFixed(1)}° away`
                          : ""}
                        {guidance.separation_deg !== undefined && ageText ? " · " : ""}
                        {ageText ? `pointing ${ageText} ago` : ""}
                      </p>
                    )}
                  </>
                )
              ) : (
                <p>Waiting for a live solve.</p>
              )}
              {counted && guidance.turn_deg !== undefined && guidance.tilt_deg !== undefined && (
                <p className="quiet">
                  turn {guidance.turn_deg >= 0 ? "clockwise" : "anticlockwise"}{" "}
                  {Math.round(Math.abs(guidance.turn_deg))}° · tilt {guidance.tilt_deg >= 0 ? "up" : "down"}{" "}
                  {Math.round(Math.abs(guidance.tilt_deg))}°
                </p>
              )}
            </>
          )}
        </>
      )}
      {goTo && goTo.state !== "done" && <GoToCard session={session} onChange={onChange} corrections={corrections} />}
      {goToDone && goTo && (
        <>
          <p role="status">{progressText(goTo)}</p>
          <GoToCorrections items={corrections} />
        </>
      )}
      <TrackControl session={session} onChange={onChange} />
>>>>>>> origin/main
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {(!goTo || goToDone) && (
            <GoToControl session={session} onChange={onChange} label={goToDone ? "GoTo again" : `GoTo ${name}`} />
          )}
          {goToEnabled && !isOnTarget && <span>or push the tube there</span>}
        </div>
        {trackHandsOver && <p>Track is on: GoTo hands Track the new target.</p>}
        <div className="flex flex-wrap gap-3">
          {isOnTarget && (
            <button type="button" className="button" onClick={() => onTarget?.()}>
              Next target
            </button>
          )}
          {showNudge && (
            <button
              type="button"
              className="button"
              aria-expanded={nudgeOpen}
              onClick={() => setNudgeOpen((open) => !open)}
            >
              Nudge
            </button>
          )}
        </div>
      </div>
      {showNudge && nudgeOpen && <NudgeBlock session={session} onChange={onChange} />}
      <McpNote motion={session.motion} />
    </section>
  );
}

/** A magnitude to a tenth of a degree, rounded half up. */
const tenths = (degrees: number) => Math.round(Math.abs(degrees) * 10) / 10;

/** One axis of the push to a tenth of a degree. A reading that rounds to zero keeps the positive word. */
function push(degrees: number, positive: string, negative: string): string {
  const t = tenths(degrees);
  return `${degrees < 0 && t > 0 ? negative : positive} ${t.toFixed(1)}°`;
}

function EventTimes({ guidance }: { guidance: Guidance }) {
  const events = [
    ["Rises", guidance.rise],
    ["Transits", guidance.transit],
    ["Sets", guidance.set],
  ] as const;
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {events.map(([label, value]) =>
        value === undefined ? null : (
          <span key={label}>
            {label}{" "}
            <time dateTime={new Date(value * 1000).toISOString()}>
              {new Date(value * 1000).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
            </time>
          </span>
        ),
      )}
    </p>
  );
}
