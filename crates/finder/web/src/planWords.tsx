// The imaging plan's words (079): shares as the table shows them and as a request sends them.
import type { PlanItem, PlanRequestItem, PlanShare } from "./api";

/** Whole minutes, rounded down: `1 h 30 min`, `1 h` or `30 min`. */
export function span(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

// A share key is present when it is neither absent nor null (077's view, D3).
function share(item: PlanItem): PlanShare {
  if (item.duration_s != null) return { duration_s: item.duration_s };
  if (item.until_set != null) return { until_set: true };
  return { subs: item.subs ?? 0 };
}

export function shareWords(item: PlanItem): string {
  const own = share(item);
  if ("duration_s" in own) return span(own.duration_s);
  if ("until_set" in own) return "until it sets";
  return `${own.subs} subs`;
}

export function keepsWords(item: PlanItem): string {
  return item.keep_subs ? "every sub" : "stack only";
}

/** The request item for a list set again: `target`, its share key, `keep_subs`, in that order. */
export function requestItem(item: PlanItem): PlanRequestItem {
  return { target: item.target, ...share(item), keep_subs: item.keep_subs };
}

/** A time the console gave, as the page draws every time: a `time` element by its ISO string. */
export function At({ t }: { t: number }) {
  const at = new Date(t * 1000);
  return (
    <time dateTime={at.toISOString()}>{at.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</time>
  );
}
