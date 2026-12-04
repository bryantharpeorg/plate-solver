// The atlas's front matter: the site and minimum altitude shared by every device.
import { useEffect, useState } from "react";
import { Field, SiteSection } from "./SiteSection";
import type { ObservingSession, SessionEdit } from "../useSession";
import { useLive } from "../useLive";
import { AimTap } from "./AimTap";
import { FieldWarning } from "./FieldWarning";
import { ScopeNodeSection } from "./ScopeNodeSection";
import { MountSection } from "./MountSection";
import { ImagingCameraSection } from "./ImagingCameraSection";
import { McpSection } from "./McpSection";
import { RecordingSection } from "./RecordingSection";

interface Props {
  session: ObservingSession;
  put: (edit: SessionEdit) => Promise<void>;
  onBack: () => void;
  onTools?: () => void;
  onChange?: () => void;
  mcp?: unknown;
}

export function SetupPage({ session, put, onBack, onTools, onChange, mcp }: Props) {
  const { live } = useLive(session);
  const [minAlt, setMinAlt] = useState("15");
  const [rotation, setRotation] = useState("");
  const [altMessage, setAltMessage] = useState<string | null>(null);
  const [rotationMessage, setRotationMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => setMinAlt(String(session.min_alt_deg ?? 15)), [session.min_alt_deg]);
  useEffect(
    () => setRotation(session.chart_rotation_deg != null ? String(session.chart_rotation_deg) : ""),
    [session.chart_rotation_deg],
  );

  const save = async (edit: SessionEdit, message: string, tell: (message: string) => void) => {
    setSaving(true);
    tell("Saving…");
    try {
      await put(edit);
      tell(message);
    } catch (e) {
      tell(e instanceof Error ? e.message : "The observing session could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const saveAltitude = () => {
    const value = Number(minAlt);
    if (!minAlt.trim() || !Number.isFinite(value) || value < 0 || value > 80) {
      setAltMessage("Minimum altitude must be 0–80°.");
      return;
    }
    void save({ min_alt_deg: value }, "Minimum altitude saved.", setAltMessage);
  };
  const saveRotation = () => {
    if (!rotation.trim()) {
      void save({ chart_rotation_deg: null }, "Chart rotation cleared.", setRotationMessage);
      return;
    }
    const value = Number(rotation);
    if (!Number.isFinite(value)) {
      setRotationMessage("Chart rotation must be a number of degrees.");
      return;
    }
    void save({ chart_rotation_deg: value }, "Chart rotation saved.", setRotationMessage);
  };

  return (
    <main className="mx-auto max-w-[32.5rem] space-y-6 px-4 pt-4 pb-16 sm:px-5 sm:pt-6">
      <header className="border border-ink p-[3px]">
        <div className="space-y-2 border border-ink px-4 py-3">
          <h1 className="chart-title text-[1.3rem]">Setup</h1>
          <p className="quiet">One observing session, shared by every device at the telescope.</p>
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
          {session.node && onTools && (
            <p>
              <a
                href="/tools"
                className="link"
                onClick={(e) => {
                  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  onTools();
                }}
              >
                Tools
              </a>
            </p>
          )}
        </div>
      </header>

      <SiteSection session={session} put={put} />

      <section aria-labelledby="setup-alt-title" className="space-y-3">
        <h2 id="setup-alt-title" className="section-title">
          Minimum altitude
        </h2>
        <form
          className="space-y-3 border-y border-rule py-4"
          onSubmit={(e) => {
            e.preventDefault();
            saveAltitude();
          }}
        >
          <div className="max-w-[12rem]">
            <Field label="Minimum altitude" unit="°" value={minAlt} onChange={setMinAlt} placeholder="15" />
          </div>
          <p className="quiet">Targets below this are too low; below 0° they are below the horizon. Allowed: 0–80°.</p>
          {altMessage && (
            <p role="status" className="text-[0.9375rem] text-ink">
              {altMessage}
            </p>
          )}
          <button type="submit" className="button button-primary" disabled={saving}>
            Save minimum altitude
          </button>
        </form>
      </section>

      <section aria-labelledby="setup-rotation-title" className="space-y-3">
        <h2 id="setup-rotation-title" className="section-title">
          Chart rotation
        </h2>
        <form
          className="space-y-3 border-y border-rule py-4"
          onSubmit={(e) => {
            e.preventDefault();
            saveRotation();
          }}
        >
          <div className="max-w-[12rem]">
            <Field label="Chart rotation" unit="°" value={rotation} onChange={setRotation} placeholder="0" />
          </div>
          <p className="quiet">
            Turns the live chart and photos counter-clockwise, in degrees. Set it once to match how the camera sits in
            its holder.
          </p>
          {rotationMessage && (
            <p role="status" className="text-[0.9375rem] text-ink">
              {rotationMessage}
            </p>
          )}
          <button type="submit" className="button button-primary" disabled={saving}>
            Save chart rotation
          </button>
        </form>
      </section>
      <ScopeNodeSection session={session} live={live} />
      <MountSection session={session} onChange={onChange} />
      <ImagingCameraSection session={session} put={put} />
      <FieldWarning field={session.field} />
      <AimTap session={session} live={live} />
      <RecordingSection session={session} onChange={onChange} />
      {mcp !== undefined && <McpSection status={mcp} />}
    </main>
  );
}
