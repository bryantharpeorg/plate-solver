// Bench testing owns its frame and solve; live reports never replace it.
import { useEffect, useRef, useState } from "react";
import { getHealth, type FrameSource, type ObservingSession, type SolveSettings } from "../api";
import { healthLine } from "../healthLine";
import { useLastSample } from "../settings";
import { useSolve } from "../useSolve";
import { Chart, DEFAULT_LAYERS, type Layers } from "./Chart";
import { ChartHeader } from "./ChartHeader";
import { FieldList, FieldRoster } from "./FieldList";
import { FramePicker, SampleGrid } from "./FramePicker";
import { Upload } from "./Icons";

export function TestingSection({ session }: { session: ObservingSession }) {
  const { state, run } = useSolve();
  const [lastSample, setLastSample] = useLastSample();
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    if (lastSample) void run({ kind: "sample", name: lastSample });
  }, [lastSample, run]);
  const [picker, setPicker] = useState(false);
  const [settings, setSettings] = useState<SolveSettings>({});
  const [layers, setLayers] = useState<Layers>(DEFAULT_LAYERS);
  const [selected, setSelected] = useState<string | null>(null);
  const [health, setHealth] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    void getHealth()
      .then((answer) => {
        if (answer && typeof answer === "object" && !Array.isArray(answer) && answer.database) {
          const line = healthLine(answer);
          if (current) setHealth(line);
        }
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);

  const open = (source: FrameSource, next = settings) => {
    if (source.kind === "sample") setLastSample(source.name);
    setSelected(null);
    void run(source, next);
  };
  const source = state.phase === "idle" ? null : state.source;
  const report = state.phase === "done" ? state.report : null;

  return (
    <section aria-label="Testing" className="min-w-0 space-y-3 sm:space-y-4">
      <h2 className="section-title">Testing</h2>
      <p className="text-ink-2">
        Solve a sample frame or a picture of your own and chart it, to test the solver without the telescope.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="button button-primary"
          onClick={() => open({ kind: "sample", name: "orion2.jpg" })}
        >
          Chart the Orion sample
        </button>
        <button type="button" className="button" onClick={() => setPicker(true)}>
          <Upload size={18} />
          Open your own frame
        </button>
      </div>
      <FramePicker
        open={picker}
        keepTopBarActive={Boolean(session.mount)}
        current={source?.kind === "sample" ? source.name : null}
        settings={settings}
        onSettings={setSettings}
        onClose={() => setPicker(false)}
        onPick={open}
      />
      {report && state.phase === "done" && (
        <>
          <ChartHeader
            level={3}
            report={report}
            label={state.label}
            sigma={settings.sigma ?? 8}
            onRetry={(sigma) => {
              const next = { ...settings, sigma };
              setSettings(next);
              open(state.source, next);
            }}
          />
          {report.pointing && <FieldRoster report={report} />}
        </>
      )}
      {state.phase === "error" && (
        <ErrorNote message={state.message} onRetry={() => void run(state.source, settings)} />
      )}
      {state.phase !== "idle" && (
        <>
          <Chart
            report={report}
            imageUrl={state.imageUrl}
            label={state.label}
            busy={state.phase === "solving"}
            layers={layers}
            onLayers={setLayers}
            session={session}
          />
          {report?.pointing && <FieldList report={report} selected={selected} onSelect={setSelected} />}
          <button type="button" className="button" onClick={() => setPicker(true)}>
            Choose another frame
          </button>
        </>
      )}
      <SampleGrid
        current={source?.kind === "sample" ? source.name : null}
        onPick={(name) => open({ kind: "sample", name })}
        heading="h3"
      />
      {health && <p className="text-sm text-ink-2">{health}</p>}
    </section>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="space-y-3 border-t-2 border-alert pt-3">
      <p className="font-semibold text-alert">That frame did not go through.</p>
      <p className="text-ink-2">{message}</p>
      <button type="button" className="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
