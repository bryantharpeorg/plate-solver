import { useId } from "react";
import type { SessionKind, SetupView } from "../api";
import { PageLink } from "./PageLink";

interface Props {
  shown: string;
  kind?: SessionKind;
  setup: SetupView | null;
  paired: boolean;
  onNavigate: (href: string) => void;
}

// FR-009's table follows the session kind; Image also needs a paired scope node.
const PAGES = {
  none: [["start", "Start", "/start"]],
  visual: [
    ["start", "Start", "/start"],
    ["observe", "Observe", "/"],
  ],
  imaging: [
    ["start", "Start", "/start"],
    ["observe", "Observe", "/"],
    ["imaging", "Image", "/imaging"],
  ],
} as const;

export function PageBar({ shown, kind, setup, paired, onNavigate }: Props) {
  const descriptionId = useId();
  const counts = kind && setup ? setup.counts : null;
  return (
    <nav
      aria-label="Pages"
      className="fixed inset-x-0 bottom-0 box-border flex h-[var(--page-bar)] items-stretch border-t border-rule bg-paper px-3 pb-[env(safe-area-inset-bottom)] xl:static xl:h-auto xl:gap-1 xl:border-0 xl:bg-transparent xl:p-0"
    >
      {PAGES[kind ?? "none"].map(([page, name, href]) =>
        page === "imaging" && !paired ? null : (
          <PageLink
            key={page}
            href={href}
            onNavigate={onNavigate}
            aria-current={shown === page ? "page" : undefined}
            aria-describedby={page === "start" && counts ? descriptionId : undefined}
            className={`flex min-h-11 flex-1 items-center justify-center gap-2 px-3 text-sm xl:flex-none ${shown === page ? "font-semibold underline underline-offset-4" : "text-ink-2 hover:bg-paper-2"}`}
          >
            {name}
            {page === "start" && counts && (
              <span aria-hidden="true" className="text-xs tabular-nums">
                {counts.done}/{counts.of}
              </span>
            )}
          </PageLink>
        ),
      )}
      {counts && (
        <span id={descriptionId} className="sr-only">
          {kind === "visual" ? "Visual" : "Imaging"} session · {counts.done} of {counts.of} done
        </span>
      )}
    </nav>
  );
}
