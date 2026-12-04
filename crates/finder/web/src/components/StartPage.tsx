import { useId, useState } from "react";
import {
  postSetupStep,
  putSetupKind,
  type ObservingSession,
  type SessionKind,
  type SetupStep,
  type SetupView,
} from "../api";
import { PageLink } from "./PageLink";

interface Props {
  session: ObservingSession;
  setup: SetupView | null;
  show: (view: SetupView) => void;
  refresh: () => Promise<void>;
  onNavigate: (href: string) => void;
  onKind: () => void;
}

const stepNames: Record<string, string> = {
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

export function StartPage({ session, setup, show, refresh, onNavigate, onKind }: Props) {
  const id = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState({ kind: setup?.kind, step: setup?.kind ? setup.next : null });
  // A first kind or a changed kind opens its next step. Polls of the same kind
  // preserve the observer's choice, including a checklist closed by hand.
  if (opened.kind !== setup?.kind) {
    setOpened({ kind: setup?.kind, step: setup?.kind ? setup.next : null });
  }

  const choose = async (kind: SessionKind) => {
    if (kind === setup?.kind || saving) return;
    setSaving(true);
    setError(null);
    try {
      const result = await putSetupKind(kind);
      if ("setup" in result) {
        if (result.setup) show(result.setup);
        onKind();
        await refresh();
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "The session kind could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-[42rem] space-y-6 px-4 pt-4 pb-16 sm:px-5 sm:pt-6">
      <header className="border border-ink p-[3px]">
        <h1 className="chart-title border border-ink px-4 py-3 text-[1.3rem]">Start</h1>
      </header>
      <section role="group" aria-labelledby={`${id}-kind`} className="space-y-3">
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
        {error && (
          <p role="alert" className="text-ink">
            {error}
          </p>
        )}
      </section>
      {setup?.kind && (
        <section aria-label="Setup checklist" className="space-y-3">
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
                      <StepActions step={step} show={show} refresh={refresh} />
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </section>
      )}
      <nav aria-label="Start's foot" className="flex flex-wrap gap-4 border-t border-rule pt-4">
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
      </nav>
    </main>
  );
}

function StepActions({ step, show, refresh }: Pick<Props, "show" | "refresh"> & { step: SetupStep }) {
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
