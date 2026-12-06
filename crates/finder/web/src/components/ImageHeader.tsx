import type { ImagingView, ObservingSession } from "../api";

export function ImageHeader({
  onBack,
}: {
  view: ImagingView | null;
  session?: ObservingSession;
  onChange?: () => void;
  onBack: () => void;
}) {
  return (
    <header className="border border-ink p-[3px]">
      <div className="space-y-2 border border-ink px-4 py-3">
        <h1 className="chart-title text-[1.3rem]">Imaging</h1>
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
      </div>
    </header>
  );
}
