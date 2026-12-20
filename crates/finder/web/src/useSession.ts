// One shared observing session, refreshed while this page is in use.
import { useCallback, useEffect, useRef, useState } from "react";
import type { ObservingSession, SessionSite } from "./api";
export type { ObservingSession, SessionSite } from "./api";

export interface SessionEdit {
  imaging_camera?: ObservingSession["imaging_camera"] | null;
  site?: SessionSite | null;
  min_alt_deg?: number;
  centre_idle?: number;
  target?: string | null;
  chart_rotation_deg?: number | null;
}

const EMPTY: ObservingSession = { site: null, min_alt_deg: undefined, target: null };

async function request(init?: RequestInit): Promise<ObservingSession> {
  const response = await (init ? fetch("/api/session", init) : fetch("/api/session"));
  if (!response.ok) {
    let message = `Session request failed (${response.status}).`;
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // A non-JSON response still has its HTTP status.
    }
    throw new Error(message);
  }
  const body = (await response.json()) as Partial<ObservingSession> | null;
  // Older page fixtures answer unknown routes with health data, without session fields.
  return {
    site: body?.site ?? null,
    min_alt_deg: body?.min_alt_deg,
    ...(body?.centre_idle != null && { centre_idle: body.centre_idle }),
    target: body?.target ?? null,
    ...(body?.session_kind != null && { session_kind: body.session_kind }),
    ...(body?.pointing !== undefined && { pointing: body.pointing }),
    ...(body?.time !== undefined && { time: body.time }),
    ...(body?.guidance != null && { guidance: body.guidance }),
    ...(body?.node != null && { node: body.node }),
    ...(body?.camera_settings != null && { camera_settings: body.camera_settings }),
    ...(body?.aim != null && { aim: body.aim }),
    ...(body?.chart_rotation_deg != null && { chart_rotation_deg: body.chart_rotation_deg }),
    ...(body?.field != null && { field: body.field }),
    ...(body?.mount != null && { mount: body.mount }),
    ...(body?.model != null && { model: body.model }),
    ...(body?.goto != null && { goto: body.goto }),
    ...(body?.goto_refusal != null && { goto_refusal: body.goto_refusal }),
    ...(body?.motion != null && { motion: body.motion }),
    ...(body?.axis_move != null && { axis_move: body.axis_move }),
    ...(body?.track != null && { track: body.track }),
    ...(body?.recording != null && { recording: body.recording }),
    ...(body?.imaging != null && { imaging: body.imaging }),
    ...(body?.imaging_camera != null && { imaging_camera: body.imaging_camera }),
    ...(body?.backlash != null && { backlash: body.backlash }),
    ...(body?.mount_sky != null && { mount_sky: body.mount_sky }),
  };
}

export function useSession() {
  const [session, setSession] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(false);
  const latest = useRef(0);
  const pendingReads = useRef(0);
  const pollMs = session.mount ? 500 : 5000;

  const read = useCallback(async () => {
    const ticket = ++latest.current;
    ++pendingReads.current;
    try {
      const next = await request();
      if (mounted.current && ticket === latest.current) {
        setSession(next);
        setLoaded(true);
        setError(null);
      }
    } catch (e) {
      if (mounted.current && ticket === latest.current) {
        setError(e instanceof Error ? e.message : "The observing session could not be loaded.");
      }
      throw e;
    } finally {
      --pendingReads.current;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    // Slow mount telemetry must finish before the next poll can supersede it.
    // Explicit refreshes after writes still take precedence over older reads.
    const refresh = () => {
      if (pendingReads.current === 0) void read().catch(() => {});
    };
    const visibility = () => {
      clearInterval(timer);
      if (document.visibilityState === "visible") {
        // A new effect must replace a read invalidated by StrictMode cleanup.
        void read().catch(() => {});
        timer = setInterval(() => {
          if (document.visibilityState === "visible") refresh();
        }, pollMs);
      }
    };
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      mounted.current = false;
      ++latest.current;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [read, pollMs]);

  const put = useCallback(
    async (edit: SessionEdit) => {
      // A read started before this edit must not replace the edited session.
      ++latest.current;
      try {
        await request({ method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(edit) });
        await read();
      } catch (e) {
        if (mounted.current) setError(e instanceof Error ? e.message : "The observing session could not be saved.");
        throw e;
      }
    },
    [read],
  );

  return { session, loaded, error, put, refresh: read };
}
