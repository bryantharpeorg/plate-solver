import type { ActivityEntry } from "../api";
import { PageLink } from "./PageLink";

interface Props {
  entry: ActivityEntry | null;
  path: string;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

export function ActivityBanner({ entry, path, onClose, onNavigate }: Props) {
  if (!entry) return null;
  return (
    <section
      aria-label="MCP activity"
      className="page-width flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-rule px-4 py-2 text-ink sm:px-5 lg:px-10"
    >
      <p className="min-w-0 flex-1 basis-48">{entry.words}</p>
      {entry.watch && entry.watch !== path && (
        <PageLink href={entry.watch} onNavigate={onNavigate} className="button">
          Watch
        </PageLink>
      )}
      <button type="button" className="button button-quiet" onClick={onClose}>
        Close
      </button>
    </section>
  );
}
