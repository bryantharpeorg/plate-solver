import { useEffect, useId, useRef, useState } from "react";
import type { StatusView } from "../api";
import { StateShape } from "./StatusBar";

interface Props {
  status: StatusView | null;
  readAt: number | null;
  onClose: () => void;
}

export function StatusPanel({ status, readAt, onClose }: Props) {
  const id = useId();
  const close = useRef<HTMLButtonElement>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const opener = document.activeElement;
    close.current?.focus();
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearInterval(timer);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  useEffect(() => {
    // The banner stays active: Escape also works after using one of its controls.
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [onClose]);

  return (
    <dialog
      open
      aria-labelledby={`${id}-title`}
      className="sheet flex flex-col overflow-hidden"
      style={{
        position: "fixed",
        inset: "var(--frame-top) 0 var(--page-bar)",
        zIndex: 20,
        maxHeight: "calc(100dvh - var(--frame-top) - var(--page-bar))",
      }}
    >
      <header className="flex shrink-0 items-center justify-between border-b border-rule px-4 py-3 sm:px-5">
        <h2 id={`${id}-title`} className="section-title">
          Status
        </h2>
        <button ref={close} type="button" className="button button-quiet" onClick={onClose}>
          Close
        </button>
      </header>
      <div className="min-h-0 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
        {status && (
          <p className="quiet">
            {status.summary}
            {readAt !== null && ` · ${Math.max(0, Math.floor((now - readAt) / 1000))} s ago`}
          </p>
        )}
        {status?.groups.map((group) => (
          <section key={group.name} className="space-y-2">
            <h3 className="group-title">{group.name}</h3>
            <ul className="divide-y divide-rule border-y border-rule">
              {group.rows.map((row) => (
                <li key={row.key} className="flex items-start gap-3 py-2.5">
                  <span className="pt-1">
                    <StateShape state={row.state} labelled />
                  </span>
                  <div className="min-w-0 break-words">
                    <p className="font-semibold">
                      {row.name}
                      {row.model && ` · ${row.model}`}
                    </p>
                    <p className="quiet">{row.words}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </dialog>
  );
}
