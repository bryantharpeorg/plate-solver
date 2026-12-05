import type { ObservingSession } from "../api";

/** The mount's turn and tilt, only for a fresh pointing that gives directions. */
export function TurnTilt({ session, stale = false }: { session: ObservingSession; stale?: boolean }) {
  const { target, guidance, pointing } = session;
  if (
    !target ||
    stale ||
    guidance?.stale ||
    guidance?.class !== "pointable" ||
    !pointing ||
    pointing.source === "upload" ||
    guidance.turn_deg === undefined ||
    guidance.tilt_deg === undefined
  )
    return null;
  return (
    <p className="quiet">
      turn {guidance.turn_deg >= 0 ? "clockwise" : "anticlockwise"} {Math.round(Math.abs(guidance.turn_deg))}° · tilt{" "}
      {guidance.tilt_deg >= 0 ? "up" : "down"} {Math.round(Math.abs(guidance.tilt_deg))}°
    </p>
  );
}
