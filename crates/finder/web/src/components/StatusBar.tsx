import type { StatusState, StatusView } from "../api";

/** Shapes remain distinct when every state uses red ink at night. */
export function StateShape({ state, labelled = false }: { state: StatusState; labelled?: boolean }) {
  return (
    <svg
      aria-hidden={labelled ? undefined : true}
      role={labelled ? "img" : undefined}
      aria-label={labelled ? { up: "Up", look: "Look at this", down: "Down" }[state] : undefined}
      viewBox="0 0 16 16"
      className={`size-4 shrink-0 ${state === "down" ? "text-alert" : ""}`}
    >
      {state === "up" ? (
        <circle cx="8" cy="8" r="4" fill="currentColor" />
      ) : state === "look" ? (
        <>
          <path d="M8 1.5 15 14H1Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 5v4m0 2v1" stroke="currentColor" strokeWidth="1.8" />
        </>
      ) : (
        <path d="m3 3 10 10M13 3 3 13" stroke="currentColor" strokeWidth="3" />
      )}
    </svg>
  );
}

export function StatusBar({ status, onOpen }: { status: StatusView | null; onOpen: () => void }) {
  const groups = status?.groups.filter((group) => group.name !== "Console" || group.state !== "up") ?? [];
  const problems = groups.filter((group) => group.state !== "up").length;
  const up = groups.filter((group) => group.state === "up").length;
  return (
    <button
      type="button"
      aria-label={status ? `Status: ${status.summary}` : "Status"}
      aria-haspopup="dialog"
      onClick={onOpen}
      className="mx-auto flex h-8 w-full max-w-[90rem] items-center gap-4 overflow-hidden border-t border-rule px-3 text-left text-sm whitespace-nowrap sm:px-5 lg:px-10"
    >
      {status ? (
        <>
          {groups.map((group) => (
            <span
              key={group.name}
              data-state={group.state}
              className={`items-center gap-1.5 ${group.state === "up" ? "hidden xl:inline-flex" : "inline-flex"}`}
            >
              <StateShape state={group.state} />
              <span className={problems >= 3 ? "max-xl:hidden" : undefined}>{group.name}</span>
              {group.state !== "up" && group.short && (
                <span className="hidden text-ink-2 xl:inline"> {group.short}</span>
              )}
            </span>
          ))}
          <span data-state="up" className="xl:hidden">
            {problems ? `${up} up` : "All up"}
          </span>
        </>
      ) : (
        "Status"
      )}
    </button>
  );
}
