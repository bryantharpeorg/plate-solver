import { useId, type ReactNode } from "react";
import type {
  ImagingCalibration,
  ImagingCameraInfo,
  ImagingFocus,
  ImagingStatus,
  ImagingView,
  ObservingSession,
} from "../api";

export function ImageRow({
  name,
  state,
  open,
  onToggle,
  children,
}: {
  name: string;
  state: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <li className="border-t border-ink">
      <button
        type="button"
        className="flex min-h-11 w-full items-center gap-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        aria-expanded={open}
        aria-controls={`${id}-block`}
        aria-labelledby={`${id}-name`}
        aria-describedby={`${id}-state`}
        onClick={onToggle}
      >
        <span id={`${id}-name`} className="font-semibold">
          {name}
        </span>
        <span id={`${id}-state`} className="quiet min-w-0 flex-1">
          {state}
        </span>
        <span aria-hidden="true" className={open ? "rotate-90" : undefined}>
          ›
        </span>
      </button>
      {open && (
        <div id={`${id}-block`} className="pb-4 pt-2">
          {children}
        </div>
      )}
    </li>
  );
}

export function focusState(focus: ImagingFocus): ReactNode {
  const tonight = focus.record?.tonight;
  if (!tonight) return "no reading tonight";
  const at = new Date(tonight.at * 1000);
  return (
    <>
      {focus.unit === "px" ? `${tonight.value.toFixed(1)} px` : `${tonight.value.toFixed(2)}″`}
      {" · "}
      <time dateTime={at.toISOString()}>
        {at.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
      </time>
    </>
  );
}

export function centreState(view: ImagingView, session?: ObservingSession): string {
  const target = session?.target;
  if (!target) return "no target";
  const frame = view.frame;
  const solved = frame?.state === "saved" && view.solve?.state === "solved" && view.solve.frame_id === frame.id;
  return `${target.messier ?? target.id}${solved ? ` · frame ${frame.id} solved` : ""}`;
}

export function calibrationState(calibration: ImagingCalibration): string {
  const count = (kind: "dark" | "flat") => {
    const n = calibration.masters.filter((master) => master.kind === kind).length;
    return n === 0 ? `no ${kind}s` : `${n} ${kind}${n === 1 ? "" : "s"}`;
  };
  return `${count("dark")} · ${count("flat")}`;
}

export function cameraState(camera: ImagingCameraInfo, status?: ImagingStatus): string {
  return `${camera.model}${status?.temp_c != null ? ` · ${status.temp_c.toFixed(1)} °C` : ""}`;
}
