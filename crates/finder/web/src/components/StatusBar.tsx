import type { StatusState, StatusView } from "../api";
import { Alert } from "./Icons";

function Shape({ state }: { state: StatusState }) {
  if (state === "look") return <Alert size={16} />;
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" width={16} height={16}>
      {state === "up" ? (
        <circle cx="10" cy="10" r="4" fill="currentColor" />
      ) : (
        <path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" strokeWidth={3.2} />
      )}
    </svg>
  );
}

export function StatusBar({ status }: { status: StatusView | null }) {
  const groups = status?.groups.filter((group) => group.name !== "Console" || group.state !== "up") ?? [];
  const problems = groups.filter((group) => group.state !== "up").length;
  const up = groups.length - problems;
  return (
    <button
      type="button"
      aria-label={status ? `Status: ${status.summary}` : "Status"}
      className="mx-auto flex h-8 w-full max-w-[90rem] items-center gap-3 overflow-hidden whitespace-nowrap px-3 text-sm sm:px-5 lg:px-10"
    >
      {status ? (
        <>
          {groups.map((group) => (
            <span
              key={group.name}
              data-state={group.state}
              className={`inline-flex shrink-0 items-center gap-1 ${group.state === "up" ? "max-xl:hidden" : ""} ${group.state === "down" ? "text-alert" : ""}`}
            >
              <Shape state={group.state} />
              <span className={problems >= 3 ? "max-xl:hidden" : undefined}>{group.name}</span>
              {group.state !== "up" && group.short && <span className="max-xl:hidden"> {group.short}</span>}
            </span>
          ))}
          <span data-state="up" className="shrink-0 xl:hidden">
            {problems ? `${up} up` : "All up"}
          </span>
        </>
      ) : (
        "Status"
      )}
    </button>
  );
}
