import type { ObservingSession } from "../api";

/** The whole-degree directions for a pointable target from a fresh pointing. */
export function TurnTilt({ session, stale }: { session: ObservingSession; stale?: boolean }) {
  const { target, guidance, pointing } = session;
  if (
    !target ||
    !pointing ||
    pointing.source === "upload" ||
    stale ||
    guidance?.stale ||
    guidance?.class !== "pointable" ||
    guidance.turn_deg === undefined ||
    guidance.tilt_deg === undefined
  ) {
    return null;
  }
  return (
    <p className="quiet">
      turn {guidance.turn_deg >= 0 ? "clockwise" : "anticlockwise"} {Math.round(Math.abs(guidance.turn_deg))}° · tilt{" "}
      {guidance.tilt_deg >= 0 ? "up" : "down"} {Math.round(Math.abs(guidance.tilt_deg))}°
    </p>
  );
}
