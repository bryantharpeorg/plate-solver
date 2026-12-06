import { useId, useState, type ReactNode } from "react";

export function ImageMore({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="space-y-4">
      <button type="button" className="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        More
      </button>
      {open && (
        <section id={id} aria-label="More" className="space-y-4">
          {children}
        </section>
      )}
    </div>
  );
}
