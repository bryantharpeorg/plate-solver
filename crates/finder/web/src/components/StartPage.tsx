import { useEffect, useId, useRef, useState } from "react";
import {
  deleteOverride,
  getOverrides,
  postSetupReset,
  postSetupStep,
  putSetupKind,
  resetModel,
  type FinderOverride,
  type LiveReport,
  type ObservingSession,
  type SessionKind,
  type SetupStep,
  type SetupView,
} from "../api";
import { useImaging } from "../useImaging";
import { AimTap } from "./AimTap";
import { AlignmentBlock } from "./AlignmentBlock";
import { CalibrationBlock } from "./CalibrationBlock";
import { FieldWarning } from "./FieldWarning";
import { FocusTool } from "./FocusTool";
import { MountSection } from "./MountSection";
import { PageLink } from "./PageLink";
import { SiteSection } from "./SiteSection";
import { mountMayMove } from "./StopButton";
import { TrackControl } from "./TrackControl";
import type { SessionEdit } from "../useSession";

interface Props {
  session: ObservingSession;
  live: LiveReport | null;
  setup: SetupView | null;
  show: (view: SetupView) => void;
  refresh: () => Promise<void>;
  onNavigate: (href: string) => void;
  onKind: () => void;
  onSession: () => void;
  onStatus: () => void;
}

export const stepNames: Record<string, string> = {
  equipment: "Equipment & site",
  finder_focus: "Focus the finder camera",
  first_solve: "First solve",
  improve_goto: "Improve GoTo",
  imaging_focus: "Focus the imaging camera",
  line_up: "Line up",
  darks_flats: "Darks & flats",
};
const places = ["①", "②", "③", "④", "⑤", "⑥", "⑦"];
const kinds: { kind: SessionKind; name: string; line: string }[] = [
  { kind: "visual", name: "Visual session", line: "An eyepiece at the focuser" },
  { kind: "imaging", name: "Imaging session", line: "The imaging camera at the focuser" },
];

export function StartPage(props: Props) {
  // Keep the imaging reader mounted for the imaging session, including while
  // its cards are closed. Visual sessions never mount it.
  return props.session.session_kind === "imaging" ? <ImagingStartPage {...props} /> : <StartBody {...props} />;
}

function ImagingStartPage(props: Props) {
  const imaging = useImaging();
  return <StartBody {...props} imaging={imaging} />;
}

function StartBody({
  session,
  live,
  setup,
  show,
  refresh,
  onNavigate,
  onKind,
  onSession,
  onStatus,
  imaging,
}: Props & { imaging?: ReturnType<typeof useImaging> }) {
  const id = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [switching, setSwitching] = useState<{ kind: SessionKind; running: string[] } | null>(null);
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (switching) keep.current?.focus();
  }, [switching]);
  const [opened, setOpened] = useState({ kind: setup?.kind, step: setup?.kind ? setup.next : null });
  // A first kind or a changed kind opens its next step. Polls of the same kind
  // preserve the observer's choice, including a checklist closed by hand.
  if (opened.kind !== setup?.kind) {
    setOpened({ kind: setup?.kind, step: setup?.kind ? setup.next : null });
  }

  const choose = async (kind: SessionKind, stop = false) => {
    if (kind === setup?.kind || saving) return;
    setSaving(true);
    setError(null);
    try {
      const result = await putSetupKind(kind, stop);
      if ("setup" in result) {
        setSwitching(null);
        if (result.setup) show(result.setup);
        onKind();
        await refresh();
      } else {
        setSwitching({ kind, running: result.running });
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "The session kind could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-[42rem] space-y-6 px-4 pt-4 pb-16 sm:px-5 sm:pt-6 lg:grid lg:max-w-[70rem] lg:grid-cols-2 lg:items-start lg:gap-x-10 lg:gap-y-6 lg:space-y-0">
      <header className="border border-ink p-[3px] lg:col-span-2">
        <h1 className="chart-title border border-ink px-4 py-3 text-[1.3rem]">Start</h1>
      </header>
      <section role="group" aria-labelledby={`${id}-kind`} className="space-y-3 lg:col-start-1 lg:row-start-2">
        <h2 id={`${id}-kind`} className="section-title">
          Session kind
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {kinds.map(({ kind, name, line }) => (
            <button
              key={kind}
              type="button"
              aria-label={name}
              aria-pressed={setup?.kind === kind}
              disabled={saving}
              className={`button flex-col items-start py-3 text-left ${setup?.kind === kind ? "button-primary" : ""}`}
              onClick={() => void choose(kind)}
            >
              <span>{name}</span>
              <span className="text-sm font-normal">{line}</span>
            </button>
          ))}
        </div>
        {setup?.needs_kind && <p className="quiet">Choose what is at the focuser tonight.</p>}
        {error && !switching && (
          <p role="alert" className="text-ink">
            {error}
          </p>
        )}
      </section>
      {setup?.kind && (
        <section aria-label="Setup checklist" className="space-y-3 lg:col-start-1 lg:row-start-3">
          <h2 className="section-title">Setup checklist</h2>
          <p className="quiet">
            {setup.counts.done} of {setup.counts.of} done
          </p>
          <div className="divide-y divide-rule border-y border-ink">
            {setup.steps.map((step, index) => {
              const name = Object.hasOwn(stepNames, step.id) ? stepNames[step.id] : step.id;
              const open = opened.step === step.id;
              const state =
                setup.next === step.id
                  ? "Next"
                  : { done: "Done", not_done: "Not done", skipped: "Skipped" }[step.state];
              const stateId = `${id}-state-${step.id}`;
              return (
                <section key={step.id} aria-label={name}>
                  <h3>
                    <button
                      type="button"
                      aria-label={name}
                      aria-expanded={open}
                      aria-describedby={stateId}
                      className="flex min-h-11 w-full items-center gap-3 py-3 text-left"
                      onClick={() => setOpened({ kind: setup.kind, step: open ? null : step.id })}
                    >
                      <span aria-hidden="true">{places[index] ?? index + 1}</span>
                      <span className="min-w-0 flex-1 font-semibold">{name}</span>
                      {step.optional && <span className="text-sm text-ink-2">optional</span>}
                      <span id={stateId} className="text-sm text-ink-2">
                        {state}
                      </span>
                    </button>
                  </h3>
                  {open && (
                    <div className="space-y-3 pb-4 text-ink-2">
                      {step.state === "not_done" && step.reason && <p>{step.reason}</p>}
                      {step.note && <p>{step.note}</p>}
                      {step.kept && (
                        <p>
                          {step.kept.from === null
                            ? "Kept"
                            : `Kept from ${new Date(step.kept.from * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}
                        </p>
                      )}
                      {step.check && <p>{step.check}</p>}
                      {step.id === "equipment" && (
                        <>
                          {step.checks && (
                            <ul className="list-disc space-y-1 pl-5">
                              {step.checks.map((check, index) => (
                                <li key={index}>{check}</li>
                              ))}
                            </ul>
                          )}
                          <EquipmentSite session={session} refresh={refresh} />
                          <button type="button" className="button" onClick={onStatus}>
                            Open Status
                          </button>
                        </>
                      )}
                      {step.id === "first_solve" && <FirstSolve session={session} onNavigate={onNavigate} />}
                      {step.id === "finder_focus" && <FocusTool camera="finder" view={null} refresh={refresh} />}
                      {step.id === "improve_goto" && <MountSection session={session} onChange={onSession} />}
                      {step.id === "imaging_focus" && (
                        <>
                          <FocusTool
                            camera="imaging"
                            view={imaging?.view ?? null}
                            refresh={imaging?.refresh ?? refresh}
                          />
                          <TrackControl session={session} onChange={onSession} />
                        </>
                      )}
                      {step.id === "line_up" &&
                        (session.session_kind === "imaging" ? (
                          <AlignmentBlock view={imaging?.view ?? null} refresh={imaging?.refresh ?? refresh} />
                        ) : (
                          <AimTap session={session} live={live} />
                        ))}
                      {step.id === "darks_flats" &&
                        (imaging?.view?.calibration ? (
                          <CalibrationBlock calibration={imaging.view.calibration} onChange={imaging.refresh} />
                        ) : (
                          <p className="quiet">The darks and flats show here once the imaging camera is ready.</p>
                        ))}
                      <StepActions
                        step={step}
                        show={show}
                        refresh={refresh}
                        hasImproveGoTo={setup.steps.some((step) => step.id === "improve_goto")}
                      />
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </section>
      )}
      <nav
        aria-label="Start's foot"
        className="flex flex-wrap gap-4 border-t border-rule pt-4 lg:col-start-2 lg:row-span-2 lg:row-start-2"
      >
        {setup?.kind === "visual" && (
          <PageLink href="/" onNavigate={onNavigate} className="link">
            Observe
          </PageLink>
        )}
        {setup?.kind === "imaging" && session.node && (
          <PageLink href="/imaging" onNavigate={onNavigate} className="link">
            Image
          </PageLink>
        )}
        {session.node && (
          <PageLink href="/tools" onNavigate={onNavigate} className="link">
            Tools
          </PageLink>
        )}
        {setup && <ResetActions session={session} setup={setup} show={show} refresh={refresh} />}
      </nav>
      {switching && (
        <dialog
          open
          aria-labelledby={`${id}-switch`}
          className="sheet"
          style={{
            position: "fixed",
            inset: "var(--frame-top) 0 var(--page-bar)",
            zIndex: 20,
            maxHeight: "calc(100dvh - var(--frame-top) - var(--page-bar))",
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !saving) setSwitching(null);
          }}
        >
          <div className="space-y-4 p-4 sm:p-5">
            <h2 id={`${id}-switch`} className="section-title">
              Switch to {switching.kind === "imaging" ? "an imaging" : "a visual"} session?
            </h2>
            {switching.running.map((holder, index) => (
              <p key={index}>
                {holder === "the imaging run"
                  ? "The imaging run stops and its stack is saved."
                  : holder === "the stack"
                    ? "The stack stops and is saved."
                    : `${holder.charAt(0).toUpperCase()}${holder.slice(1)} stops.`}
              </p>
            ))}
            <p>Nothing else is cleared: tonight's syncs, the target, the focus and the aim point stay.</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="button button-primary"
                disabled={saving}
                onClick={() => void choose(switching.kind, true)}
              >
                Switch to {switching.kind}
              </button>
              <button ref={keep} type="button" className="button" disabled={saving} onClick={() => setSwitching(null)}>
                Keep {setup?.kind}
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
          </div>
        </dialog>
      )}
    </main>
  );
}

const finderSettings: Record<string, { name: string; unit: string }> = {
  "finder_camera.exposure_ms": { name: "Exposure", unit: " ms" },
  "finder_camera.gain": { name: "Gain", unit: "" },
  "finder_camera.sigma": { name: "Detection threshold", unit: " σ" },
};

function FirstSolve({ session, onNavigate }: Pick<Props, "session" | "onNavigate">) {
  const [overrides, setOverrides] = useState<FinderOverride[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void getOverrides().then((view) => {
      if (active) setOverrides(view);
    });
    return () => {
      active = false;
    };
  }, []);
  const restore = async (setting: string) => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await deleteOverride(setting);
      setOverrides(await getOverrides());
    } catch (error) {
      setError(error instanceof Error ? error.message : "The setting could not be restored.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="space-y-3">
      <PageLink href="/" onNavigate={onNavigate} className="link">
        Open Observe to watch it
      </PageLink>
      <FieldWarning field={session.field} />
      {overrides?.map((entry) => {
        if (entry?.override !== true || !Object.hasOwn(finderSettings, entry.setting)) return null;
        const { name, unit } = finderSettings[entry.setting]!;
        const format = (value: number | "auto") => (value === "auto" ? "automatic" : `${value}${unit}`);
        const recommended = entry.recommended === "auto" ? (entry.auto_now ?? "auto") : entry.recommended;
        return (
          <div key={entry.setting} className="space-y-2">
            <p>{`${name} ${format(entry.value)} · yours · recommended ${format(recommended)}`}</p>
            <button type="button" className="button" disabled={saving} onClick={() => void restore(entry.setting)}>
              Use recommended {name.toLowerCase()}
            </button>
          </div>
        );
      })}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function ResetActions({
  session,
  setup,
  show,
  refresh,
}: Pick<Props, "session" | "show" | "refresh"> & { setup: SetupView }) {
  const id = useId();
  const [more, setMore] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const moving = mountMayMove(session.mount, session.goto, undefined, session.motion);
  const reset = async (what: string, name: string) => {
    if (pending) return;
    setPending(true);
    setMessage(null);
    setError(null);
    try {
      if (what === "setup" || what === "aim_point" || what === "optics") {
        const view = await postSetupReset(what);
        if (view) show(view);
      } else if (what === "night" || what === "fixed") {
        await resetModel(what);
      } else {
        throw new Error("This reset is not available.");
      }
      await refresh();
      setMessage(`Done: ${name}.`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "The reset could not be saved.");
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <button type="button" className="button" aria-expanded={more} aria-controls={id} onClick={() => setMore(!more)}>
        More
      </button>
      {more && (
        <div id={id} className="w-full space-y-3">
          {setup.resets.map(({ what, name, clears }, index) => (
            <div key={what} className="space-y-1">
              <button
                type="button"
                className="button"
                aria-describedby={`${id}-${index}`}
                disabled={pending || (moving && (what === "night" || what === "fixed"))}
                onClick={() => void reset(what, name)}
              >
                {name}
              </button>
              <p id={`${id}-${index}`} className="quiet">
                {clears}
              </p>
            </div>
          ))}
        </div>
      )}
      {message && (
        <p role="status" className="w-full">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="w-full">
          {error}
        </p>
      )}
    </>
  );
}

function EquipmentSite({ session, refresh }: Pick<Props, "session" | "refresh">) {
  const [site, setSite] = useState(session.site);
  useEffect(() => setSite(session.site), [session.site?.lat_deg, session.site?.lon_deg]);
  const put = async (edit: SessionEdit) => {
    const response = await fetch("/api/session", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(edit),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error || `Session request failed (${response.status}).`);
    }
    setSite(edit.site ?? null);
    await refresh();
  };
  return <SiteSection session={{ ...session, site }} put={put} />;
}

function StepActions({
  step,
  show,
  refresh,
  hasImproveGoTo,
}: Pick<Props, "show" | "refresh"> & { step: SetupStep; hasImproveGoTo: boolean }) {
  const unavailableId = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = async (action: Parameters<typeof postSetupStep>[1]) => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const view = await postSetupStep(step.id, action);
      if (view) show(view);
      await refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "The step could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      {step.state === "not_done" && step.unavailable && (
        <p id={unavailableId} className="quiet">
          {step.unavailable}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {step.id === "equipment" && step.missing?.includes("mount") && (
          <button type="button" className="button" disabled={saving} onClick={() => void act("push_to_only")}>
            Push-to only
          </button>
        )}
        {step.id === "equipment" && !hasImproveGoTo && (
          <button type="button" className="button" disabled={saving} onClick={() => void act("with_mount")}>
            I have a mount
          </button>
        )}
        {step.state === "not_done" && (
          <button
            type="button"
            className="button"
            disabled={saving}
            aria-describedby={step.unavailable ? unavailableId : undefined}
            onClick={() => void act("skip")}
          >
            Skip
          </button>
        )}
        {step.state === "skipped" && (
          <button type="button" className="button" disabled={saving} onClick={() => void act("unskip")}>
            Undo skip
          </button>
        )}
        {step.kept && (
          <button
            type="button"
            className="button"
            disabled={saving}
            onClick={() => void act(step.state === "done" ? "redo" : "keep")}
          >
            {step.state === "done" ? "Redo" : "Keep"}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-ink">
          {error}
        </p>
      )}
    </div>
  );
}
